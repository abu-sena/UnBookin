import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  getOriginalAccess: vi.fn(),
  rows: [] as unknown[][],
}));

vi.mock('@/lib/originals/access', () => ({
  getOriginalAccess: mocks.getOriginalAccess,
}));

vi.mock('@/db', () => {
  const chain = () => {
    const node: Record<string, unknown> = {};
    const next = () => Promise.resolve(mocks.rows.shift() ?? []);
    node.from = () => node;
    node.leftJoin = () => node;
    node.where = () => node;
    node.orderBy = next;
    node.limit = next;
    node.then = (resolve: (value: unknown) => unknown) => next().then(resolve);
    return node;
  };
  return { db: { select: () => chain() } };
});

import { getUnbookPath } from '@/lib/learning/queries';

const USER_ID = '8f9e3f1e-5d2a-4c6e-9b4d-1a2b3c4d5e6f';
const ADMIN_USER = '0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d';
const ORIGINAL_ID = '11111111-1111-4111-8111-111111111111';
const UNBOOK_ID = '22222222-2222-4222-8222-222222222222';

const modulesRows = [0, 1, 2].map((index) => ({
  id: `3333333${index}-3333-4333-8333-333333333333`,
  title: `Modul ${index + 1}`,
  summary: null,
  estimatedMinutes: 10,
  status: null,
}));

function unbook(overrides: Record<string, unknown> = {}) {
  return {
    id: UNBOOK_ID,
    userId: ADMIN_USER,
    originalId: ORIGINAL_ID,
    title: 'Fokus Dalam',
    bigIdea: 'Fokus.',
    status: 'ready',
    takenDownAt: null,
    ...overrides,
  };
}

beforeEach(() => {
  mocks.rows = [];
  mocks.getOriginalAccess.mockReset();
  mocks.getOriginalAccess.mockResolvedValue({
    reason: 'sample',
    full: false,
    openModuleCount: 1,
  });
});

describe('getUnbookPath for an Original', () => {
  it('opens only the sample modules for a free reader', async () => {
    mocks.rows = [[unbook()], modulesRows];

    const path = await getUnbookPath({ userId: USER_ID }, { unbookId: UNBOOK_ID });

    expect(path.modules.map((node) => node.state)).toEqual(['available', 'locked', 'locked']);
    expect(path.continueModuleId).toBe(modulesRows[0]!.id);
    expect(mocks.getOriginalAccess).toHaveBeenCalledWith({ userId: USER_ID }, ORIGINAL_ID);
  });

  it('follows progress through every module with plan access', async () => {
    mocks.getOriginalAccess.mockResolvedValue({
      reason: 'plan',
      full: true,
      openModuleCount: Infinity,
    });
    mocks.rows = [
      [unbook()],
      modulesRows.map((row, index) => ({ ...row, status: index < 2 ? 'read' : null })),
    ];

    const path = await getUnbookPath({ userId: USER_ID }, { unbookId: UNBOOK_ID });

    expect(path.modules.map((node) => node.state)).toEqual(['done', 'done', 'available']);
  });

  it('hides another private Unbook and every taken-down Unbook', async () => {
    mocks.rows = [
      [unbook({ userId: '99999999-9999-4999-8999-999999999999', originalId: null })],
    ];
    await expect(
      getUnbookPath({ userId: USER_ID }, { unbookId: UNBOOK_ID }),
    ).rejects.toMatchObject({ code: 'notFound' });

    mocks.rows = [[unbook({ takenDownAt: new Date() })]];
    await expect(
      getUnbookPath({ userId: USER_ID }, { unbookId: UNBOOK_ID }),
    ).rejects.toMatchObject({ code: 'notFound' });
  });
});
