import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  state: { rows: [] as unknown[][] },
  resolveActivePlan: vi.fn(),
}));

vi.mock('@/db', () => {
  const chain = (rows: unknown[]) => {
    const value: Record<string, unknown> = {};
    value.from = () => value;
    value.innerJoin = () => value;
    value.where = () => value;
    value.limit = async () => rows;
    return value;
  };
  return { db: { select: () => chain(mocks.state.rows.shift() ?? []) } };
});

vi.mock('@/lib/billing/active-plan', () => ({
  resolveActivePlan: mocks.resolveActivePlan,
}));

import { getOriginalAccess } from '@/lib/originals/access';

const ORIGINAL_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';

const published = {
  id: ORIGINAL_ID,
  isPublished: true,
  sampleModuleCount: 2,
};

function plan(originalsAccess: 'sample' | 'full') {
  return { limits: { originalsAccess } };
}

beforeEach(() => {
  mocks.state.rows = [];
  mocks.resolveActivePlan.mockReset();
  mocks.resolveActivePlan.mockResolvedValue(plan('sample'));
});

describe('getOriginalAccess', () => {
  it('returns none for an unknown or malformed Original', async () => {
    await expect(getOriginalAccess({ userId: USER_ID }, 'not-a-uuid')).resolves.toEqual({
      reason: 'none',
      full: false,
      openModuleCount: 0,
    });

    mocks.state.rows = [[]];
    await expect(getOriginalAccess({ userId: USER_ID }, ORIGINAL_ID)).resolves.toEqual({
      reason: 'none',
      full: false,
      openModuleCount: 0,
    });
    expect(mocks.resolveActivePlan).not.toHaveBeenCalled();
  });

  it('returns none for an unpublished Original and a signed-out reader', async () => {
    mocks.state.rows = [[{ ...published, isPublished: false }]];
    await expect(getOriginalAccess({ userId: USER_ID }, ORIGINAL_ID)).resolves.toMatchObject({
      reason: 'none',
      full: false,
    });
    expect(mocks.resolveActivePlan).not.toHaveBeenCalled();

    mocks.state.rows = [[published]];
    await expect(getOriginalAccess(null, ORIGINAL_ID)).resolves.toMatchObject({
      reason: 'none',
      full: false,
    });
  });

  it('gives an admin a full preview even before publishing', async () => {
    mocks.state.rows = [[{ ...published, isPublished: false }]];
    await expect(
      getOriginalAccess({ userId: USER_ID, role: 'admin' }, ORIGINAL_ID),
    ).resolves.toEqual({ reason: 'plan', full: true, openModuleCount: Infinity });
  });

  it('opens everything for an active plan whose limits allow full access', async () => {
    mocks.state.rows = [[published]];
    mocks.resolveActivePlan.mockResolvedValue(plan('full'));

    await expect(getOriginalAccess({ userId: USER_ID }, ORIGINAL_ID)).resolves.toEqual({
      reason: 'plan',
      full: true,
      openModuleCount: Infinity,
    });
    expect(mocks.resolveActivePlan).toHaveBeenCalledWith(USER_ID);
  });

  it('opens everything for a paid single purchase', async () => {
    mocks.state.rows = [[published], [{ id: 'purchase-1' }]];

    await expect(getOriginalAccess({ userId: USER_ID }, ORIGINAL_ID)).resolves.toEqual({
      reason: 'purchase',
      full: true,
      openModuleCount: Infinity,
    });
  });

  it('falls back to the sample when the plan is sample and there is no paid purchase', async () => {
    mocks.state.rows = [[published], []];

    await expect(getOriginalAccess({ userId: USER_ID }, ORIGINAL_ID)).resolves.toEqual({
      reason: 'sample',
      full: false,
      openModuleCount: 2,
    });
  });

  it('never opens a negative sample count', async () => {
    mocks.state.rows = [[{ ...published, sampleModuleCount: -3 }], []];

    await expect(getOriginalAccess({ userId: USER_ID }, ORIGINAL_ID)).resolves.toMatchObject({
      reason: 'sample',
      full: false,
      openModuleCount: 0,
    });
  });
});
