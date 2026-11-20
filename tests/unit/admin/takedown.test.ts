import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/db', async () => {
  const { fake } = await import('./fake-db');
  return { db: fake.db };
});
vi.mock('@/lib/auth/session', () => ({ requireAdmin: mocks.requireAdmin }));

import { auditLogs, originals, takedownRequests, unbooks } from '@/db/schema';
import { fake } from './fake-db';
import { listFailedUnbooks } from '@/lib/admin/failed-unbooks';
import { resolveTakedown } from '@/lib/admin/takedown';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const ADMIN = { id: ACTOR, role: 'admin' as const };
const REQUEST = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const UNBOOK = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

beforeEach(() => {
  fake.reset();
  mocks.requireAdmin.mockReset().mockResolvedValue(ADMIN);
});

describe('resolveTakedown', () => {
  it('refuses non-admins before writing', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('notFound'));
    await expect(
      resolveTakedown({ requestId: REQUEST, action: 'reject' }),
    ).rejects.toThrow('notFound');
    expect(fake.records.transactions).toBe(0);
  });

  it('takes down the Unbook, unpublishes its Original and audits it', async () => {
    fake.queue([{ id: REQUEST }], [{ id: UNBOOK }], [], [], [], []);

    await expect(
      resolveTakedown({ requestId: REQUEST, action: 'take_down', unbookId: UNBOOK }),
    ).resolves.toEqual({ status: 'resolved' });

    expect(fake.records.updates[0]?.table).toBe(unbooks);
    expect((fake.records.updates[0]?.set as { takenDownAt: Date }).takenDownAt).toBeInstanceOf(
      Date,
    );
    expect(fake.records.updates[1]?.table).toBe(originals);
    expect(fake.records.updates[1]?.set).toEqual({ isPublished: false });
    expect(fake.records.updates[2]?.table).toBe(takedownRequests);
    expect(fake.records.updates[2]?.set).toEqual({ status: 'resolved' });
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'unbook.take_down',
      targetType: 'unbook',
      targetId: UNBOOK,
      meta: { requestId: REQUEST },
    });
  });

  it('requires an Unbook for take_down and rejects a request otherwise', async () => {
    fake.queue([{ id: REQUEST }]);
    await expect(
      resolveTakedown({ requestId: REQUEST, action: 'take_down' }),
    ).rejects.toMatchObject({ code: 'invalidInput' });
    expect(fake.records.updates).toHaveLength(0);

    fake.reset();
    fake.queue([{ id: REQUEST }], [], []);
    await expect(resolveTakedown({ requestId: REQUEST, action: 'reject' })).resolves.toEqual({
      status: 'rejected',
    });
    expect(fake.records.updates[0]?.set).toEqual({ status: 'rejected' });
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'takedown.reject',
    });
  });
});

describe('listFailedUnbooks', () => {
  it('paginates failed Unbooks with stage, safe code and owner email', async () => {
    const rows = Array.from({ length: 21 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      title: `Failed ${index}`,
      stage: 'failed',
      errorCode: 'generationUnavailable',
      ownerEmail: `owner${index}@example.com`,
      createdAt: new Date(Date.UTC(2026, 10, 20, 10, 0, index)),
    }));
    fake.queue(rows);
    const page = await listFailedUnbooks({});
    expect(page.items).toHaveLength(20);
    expect(page.items[0]).toMatchObject({
      stage: 'failed',
      errorCode: 'generationUnavailable',
    });
    expect(page.nextCursor).toBeTruthy();
  });

  it('refuses non-admins', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('notFound'));
    await expect(listFailedUnbooks({})).rejects.toThrow('notFound');
    expect(fake.records.selects).toHaveLength(0);
  });
});
