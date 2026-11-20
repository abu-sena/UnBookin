import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  getOriginalAccess: vi.fn(),
}));

vi.mock('@/lib/originals/access', () => ({
  getOriginalAccess: mocks.getOriginalAccess,
}));

vi.mock('@/db', async () => {
  const { fake } = await import('../learning/fake-db');
  return { db: fake.db };
});

import { ownedReadyUnbook, ownedReadyUnbookRead } from '@/lib/learning/identity';
import { fake } from '../learning/fake-db';

const USER_ID = '8f9e3f1e-5d2a-4c6e-9b4d-1a2b3c4d5e6f';
const OTHER_USER = '9a0b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d';
const ADMIN_USER = '0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d';
const ORIGINAL_ID = '11111111-1111-4111-8111-111111111111';
const PRIVATE_UNBOOK = '22222222-2222-4222-8222-222222222222';
const ORIGINAL_UNBOOK = '33333333-3333-4333-8333-333333333333';
const MODULE_ID = '44444444-4444-4444-8444-444444444444';

const identity = { userId: USER_ID };

function moduleRow(sortOrder = 0) {
  return {
    id: MODULE_ID,
    unbookId: ORIGINAL_UNBOOK,
    sortOrder,
    title: 'Modul',
    summary: null,
    content: {},
    estimatedMinutes: 5,
    sourcePageFrom: null,
    sourcePageTo: null,
  };
}

function unbookRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PRIVATE_UNBOOK,
    userId: USER_ID,
    originalId: null,
    status: 'ready',
    takenDownAt: null,
    ...overrides,
  };
}

function access(reason: 'plan' | 'purchase' | 'sample' | 'none') {
  if (reason === 'plan' || reason === 'purchase') {
    return { reason, full: true, openModuleCount: Infinity };
  }
  if (reason === 'sample') return { reason, full: false, openModuleCount: 1 };
  return { reason, full: false, openModuleCount: 0 };
}

beforeEach(() => {
  fake.reset();
  mocks.getOriginalAccess.mockReset();
  mocks.getOriginalAccess.mockResolvedValue(access('sample'));
});

describe('ownedReadyUnbookRead', () => {
  it('lets the owner read their own ready Unbook', async () => {
    fake.results.push([{ module: moduleRow(), unbook: unbookRow() }]);

    const result = await ownedReadyUnbookRead(identity, MODULE_ID);

    expect(result.unbook.id).toBe(PRIVATE_UNBOOK);
    expect(mocks.getOriginalAccess).not.toHaveBeenCalled();
  });

  it("hides another user's private Unbook", async () => {
    fake.results.push([
      { module: moduleRow(), unbook: unbookRow({ id: PRIVATE_UNBOOK, userId: OTHER_USER }) },
    ]);

    await expect(ownedReadyUnbookRead(identity, MODULE_ID)).rejects.toMatchObject({
      code: 'notFound',
    });
    expect(mocks.getOriginalAccess).not.toHaveBeenCalled();
  });

  it('lets a free user read the sample module of an Original', async () => {
    mocks.getOriginalAccess.mockResolvedValue(access('sample'));
    fake.results.push(
      [
        { module: moduleRow(0), unbook: unbookRow({ id: ORIGINAL_UNBOOK, userId: ADMIN_USER, originalId: ORIGINAL_ID }) },
      ],
      [{ value: 0 }],
    );

    const result = await ownedReadyUnbookRead(identity, MODULE_ID);

    expect(result.module.id).toBe(MODULE_ID);
    expect(mocks.getOriginalAccess).toHaveBeenCalledWith({ userId: USER_ID }, ORIGINAL_ID);
  });

  it('locks modules past the sample count for a free user', async () => {
    mocks.getOriginalAccess.mockResolvedValue(access('sample'));
    fake.results.push(
      [
        { module: moduleRow(2), unbook: unbookRow({ id: ORIGINAL_UNBOOK, userId: ADMIN_USER, originalId: ORIGINAL_ID }) },
      ],
      [{ value: 2 }],
    );

    await expect(ownedReadyUnbookRead(identity, MODULE_ID)).rejects.toMatchObject({
      code: 'notFound',
    });
  });

  it.each(['plan', 'purchase'] as const)(
    'lets %s access read every Original module',
    async (reason) => {
      mocks.getOriginalAccess.mockResolvedValue(access(reason));
      fake.results.push([
        { module: moduleRow(5), unbook: unbookRow({ id: ORIGINAL_UNBOOK, userId: ADMIN_USER, originalId: ORIGINAL_ID }) },
      ]);

      const result = await ownedReadyUnbookRead(identity, MODULE_ID);

      expect(result.module.id).toBe(MODULE_ID);
    },
  );

  it('hides a taken-down Unbook from its owner', async () => {
    fake.results.push([
      {
        module: moduleRow(),
        unbook: unbookRow({ takenDownAt: new Date('2026-11-20T00:00:00Z') }),
      },
    ]);

    await expect(ownedReadyUnbookRead(identity, MODULE_ID)).rejects.toMatchObject({
      code: 'notFound',
    });
  });

  it('hides an Original when the access contract says none', async () => {
    mocks.getOriginalAccess.mockResolvedValue(access('none'));
    fake.results.push([
      { module: moduleRow(), unbook: unbookRow({ id: ORIGINAL_UNBOOK, userId: ADMIN_USER, originalId: ORIGINAL_ID }) },
    ]);

    await expect(ownedReadyUnbookRead(identity, MODULE_ID)).rejects.toMatchObject({
      code: 'notFound',
    });
  });

  it('rejects a module that is not ready or does not exist', async () => {
    fake.results.push([{ module: moduleRow(), unbook: unbookRow({ status: 'generating' }) }]);
    await expect(ownedReadyUnbookRead(identity, MODULE_ID)).rejects.toMatchObject({
      code: 'notFound',
    });

    fake.reset();
    fake.results.push([]);
    await expect(ownedReadyUnbookRead(identity, MODULE_ID)).rejects.toMatchObject({
      code: 'notFound',
    });
  });
});

describe('ownedReadyUnbook', () => {
  it('uses the same Original access rule inside a transaction', async () => {
    mocks.getOriginalAccess.mockResolvedValue(access('purchase'));
    fake.results.push([
      { module: moduleRow(1), unbook: unbookRow({ id: ORIGINAL_UNBOOK, userId: ADMIN_USER, originalId: ORIGINAL_ID }) },
    ]);

    const result = await ownedReadyUnbook(fake.tx as never, identity, MODULE_ID);

    expect(result.unbook.originalId).toBe(ORIGINAL_ID);
    expect(fake.recorded.selects[0]?.locked).toBe(true);
  });
});
