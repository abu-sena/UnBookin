import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/db', async () => {
  const { fake } = await import('./fake-db');
  return { db: fake.db };
});
vi.mock('@/lib/auth/session', () => ({ requireAdmin: mocks.requireAdmin }));

import { fake } from './fake-db';
import { getAdminDashboard } from '@/lib/admin/dashboard';

const ADMIN = { id: '11111111-1111-4111-8111-111111111111', role: 'admin' as const };
const NOW = new Date('2026-11-20T10:00:00.000Z');

beforeEach(() => {
  fake.reset();
  mocks.requireAdmin.mockReset().mockResolvedValue(ADMIN);
});

describe('getAdminDashboard', () => {
  it('computes the E16-01 numbers from aggregate rows', async () => {
    fake.queue(
      [{ value: 3 }],
      [{ value: 10 }],
      [{ value: 4 }],
      [{ value: 9 }],
      [{ value: 2 }],
      [{ value: 5 }],
      [{ value: 6 }],
      [{ value: '150000' }],
      [{ value: '0.500000' }],
      [{ value: '1.250000' }],
      [{ value: 4 }],
    );

    await expect(getAdminDashboard(NOW)).resolves.toEqual({
      newUsersToday: 3,
      newUsers7d: 10,
      dau: 4,
      wau: 9,
      unbooksToday: 2,
      unbooksThisMonth: 5,
      activePaidSubscribers: 6,
      revenueThisMonthIdr: 150000,
      aiCostTodayUsd: 0.5,
      aiCostThisMonthUsd: 1.25,
      avgAiCostPerReadyUnbookUsd: 0.3125,
    });
    expect(fake.records.selects).toHaveLength(11);
  });

  it('returns zero average when no ready Unbook exists this month', async () => {
    fake.queue(
      [{ value: 0 }],
      [{ value: 0 }],
      [{ value: 0 }],
      [{ value: 0 }],
      [{ value: 0 }],
      [{ value: 0 }],
      [{ value: 0 }],
      [{ value: null }],
      [{ value: null }],
      [{ value: '1.000000' }],
      [{ value: 0 }],
    );
    const result = await getAdminDashboard(NOW);
    expect(result.avgAiCostPerReadyUnbookUsd).toBe(0);
    expect(result.revenueThisMonthIdr).toBe(0);
  });

  it('refuses a non-admin before any query', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('notFound'));
    await expect(getAdminDashboard(NOW)).rejects.toThrow('notFound');
    expect(fake.records.selects).toHaveLength(0);
  });
});
