import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  sendSourceUploaded: vi.fn(),
  retrySourceProcessing: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/db', async () => {
  const { fake } = await import('./fake-db');
  return { db: fake.db };
});
vi.mock('@/lib/auth/session', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('@/inngest/events', () => ({ sendSourceUploaded: mocks.sendSourceUploaded }));
vi.mock('@/lib/sources/lifecycle', () => ({
  retrySourceProcessing: mocks.retrySourceProcessing,
}));

import { auditLogs, modules, originals, unbooks } from '@/db/schema';
import { fake } from './fake-db';
import {
  attachManuscript,
  createOriginal,
  setOriginalPublished,
  updateOriginalModule,
} from '@/lib/admin/originals';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const ADMIN = { id: ACTOR, role: 'admin' as const };
const ORIGINAL = '66666666-6666-4666-8666-666666666666';
const UNBOOK = '77777777-7777-4777-8777-777777777777';
const MODULE = '88888888-8888-4888-8888-888888888888';
const SOURCE = '99999999-9999-4999-8999-999999999999';
const INTEREST = '44444444-4444-4444-8444-444444444444';

const content = {
  bigIdea: 'Big idea',
  whyItMatters: 'Why',
  layers: {
    eli5: 'Explain',
    practitioner: [{ concept: 'C', explanation: 'E', chunkRefs: [] }],
    expert: { assumptions: [], evidence: [], critiques: [], compareWith: [] },
  },
  conceptMap: {
    nodes: [{ id: 'a', label: 'A', kind: 'core' as const }],
    edges: [],
  },
  application: {
    caseStudy: { title: 'T', situation: 'S', howToApply: [] },
    tools: [],
    actionThisWeek: { title: 'Do', steps: [], doneWhen: 'Done' },
    commonMistakes: [],
  },
  estimatedMinutes: 10,
};

beforeEach(() => {
  fake.reset();
  mocks.requireAdmin.mockReset().mockResolvedValue(ADMIN);
  mocks.sendSourceUploaded.mockReset().mockResolvedValue(undefined);
  mocks.retrySourceProcessing.mockReset().mockResolvedValue(undefined);
});

describe('admin originals', () => {
  it('refuses non-admins before writing', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('notFound'));
    await expect(
      createOriginal({
        slug: 'book',
        title: 'Book',
        authorName: 'Author',
        interestId: INTEREST,
        priceIdr: 1000,
      }),
    ).rejects.toThrow('notFound');
    expect(fake.records.inserts).toHaveLength(0);
  });

  it('creates an Original with an audit row', async () => {
    fake.queue([{ id: ORIGINAL }], []);
    await createOriginal({
      slug: 'book',
      title: 'Book',
      authorName: 'Author',
      interestId: INTEREST,
      priceIdr: 1000,
    });
    expect(fake.records.inserts.find((row) => row.table === originals)?.values).toMatchObject({
      slug: 'book',
      sampleModuleCount: 1,
    });
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'original.create',
      targetId: ORIGINAL,
    });
  });

  it('links an admin-uploaded manuscript and starts the normal pipeline', async () => {
    fake.queue(
      [{ id: ORIGINAL }],
      [{ id: SOURCE }],
      [{ id: UNBOOK, status: 'queued' }],
      [],
      [],
      [],
    );

    await expect(attachManuscript({ originalId: ORIGINAL, sourceId: SOURCE })).resolves.toEqual({
      unbookId: UNBOOK,
    });
    expect(fake.records.updates[0]?.table).toBe(originals);
    expect(fake.records.updates[1]?.table).toBe(unbooks);
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'original.attach',
      targetId: ORIGINAL,
      meta: { sourceId: SOURCE, unbookId: UNBOOK },
    });
    expect(mocks.sendSourceUploaded).toHaveBeenCalledWith({
      sourceId: SOURCE,
      userId: ACTOR,
      unbookId: UNBOOK,
    });
  });

  it('retries a failed attached manuscript through the existing retry flow', async () => {
    fake.queue(
      [{ id: ORIGINAL }],
      [{ id: SOURCE }],
      [{ id: UNBOOK, status: 'failed' }],
      [],
      [],
      [],
    );
    await attachManuscript({ originalId: ORIGINAL, sourceId: SOURCE });
    expect(mocks.retrySourceProcessing).toHaveBeenCalledWith(ACTOR, UNBOOK);
    expect(mocks.sendSourceUploaded).not.toHaveBeenCalled();
  });

  it('rejects invalid module content and non-Original modules', async () => {
    await expect(
      updateOriginalModule({ moduleId: MODULE, content: { bigIdea: 'only' } }),
    ).rejects.toMatchObject({ code: 'invalidInput' });
    expect(fake.records.transactions).toBe(0);

    fake.queue([]);
    await expect(updateOriginalModule({ moduleId: MODULE, content })).rejects.toMatchObject({
      code: 'notFound',
    });
    expect(fake.records.updates).toHaveLength(0);
  });

  it('updates a valid Original module without putting content in the audit meta', async () => {
    fake.queue([{ moduleId: MODULE, originalId: ORIGINAL }], [], []);
    await updateOriginalModule({ moduleId: MODULE, content });
    expect(fake.records.updates[0]?.table).toBe(modules);
    const audit = fake.records.inserts.find((row) => row.table === auditLogs)?.values as {
      meta: Record<string, unknown>;
    };
    expect(Object.keys(audit.meta)).toEqual(['originalId']);
    expect(audit.meta).not.toHaveProperty('content');
  });

  it('publish requires a ready, non-taken-down Unbook', async () => {
    fake.queue(
      [{ id: ORIGINAL, unbookId: UNBOOK }],
      [{ status: 'generating', takenDownAt: null }],
    );
    await expect(
      setOriginalPublished({ originalId: ORIGINAL, published: true }),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(fake.records.updates).toHaveLength(0);

    fake.queue(
      [{ id: ORIGINAL, unbookId: UNBOOK }],
      [{ status: 'ready', takenDownAt: null }],
      [],
      [],
    );
    await expect(
      setOriginalPublished({ originalId: ORIGINAL, published: true }),
    ).resolves.toEqual({ published: true });
    expect(fake.records.updates[0]?.set).toEqual({ isPublished: true });
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'original.publish',
    });
  });
});
