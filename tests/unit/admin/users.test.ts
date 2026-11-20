import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), resolveActivePlan: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/db', async () => {
  const { fake } = await import('./fake-db');
  return { db: fake.db };
});
vi.mock('@/lib/auth/session', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('@/lib/billing/active-plan', () => ({ resolveActivePlan: mocks.resolveActivePlan }));

import { auditLogs, plans, sessions, subscriptions, users } from '@/db/schema';
import { fake } from './fake-db';
import { getAdminUser, grantTemporaryPlan, searchUsers, setUserDisabled } from '@/lib/admin/users';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const TARGET = '22222222-2222-4222-8222-222222222222';
const ADMIN = { id: ACTOR, role: 'admin' as const };
const SUBSCRIPTION = 'dddddddd-3333-4333-8333-dddddddddddd';

beforeEach(() => {
  fake.reset();
  mocks.requireAdmin.mockReset().mockResolvedValue(ADMIN);
  mocks.resolveActivePlan.mockReset().mockResolvedValue(null);
});

describe('admin user actions', () => {
  it('refuses non-admins before any database write', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('notFound'));
    await expect(setUserDisabled({ userId: TARGET, disabled: true })).rejects.toThrow('notFound');
    await expect(grantTemporaryPlan({ userId: TARGET, planCode: 'pro_monthly', days: 7 })).rejects.toThrow(
      'notFound',
    );
    expect(fake.records.transactions).toBe(0);
    expect(fake.records.inserts).toHaveLength(0);
  });

  it('refuses to disable self and another admin', async () => {
    fake.queue([{ id: ACTOR, role: 'user' }]);
    await expect(setUserDisabled({ userId: ACTOR, disabled: true })).rejects.toMatchObject({
      code: 'forbidden',
    });

    fake.queue([{ id: TARGET, role: 'admin' }]);
    await expect(setUserDisabled({ userId: TARGET, disabled: true })).rejects.toMatchObject({
      code: 'forbidden',
    });
    expect(fake.records.updates).toHaveLength(0);
    expect(fake.records.deletes).toHaveLength(0);
  });

  it('disabling deletes sessions and writes one audit row in the same transaction', async () => {
    fake.queue([{ id: TARGET, role: 'user' }], [], [], []);

    const result = await setUserDisabled({ userId: TARGET, disabled: true });
    expect(result.disabled).toBe(true);
    expect(result.disabledAt).toBeInstanceOf(Date);

    expect(fake.records.updates).toHaveLength(1);
    expect(fake.records.updates[0]?.table).toBe(users);
    expect(fake.records.deletes).toHaveLength(1);
    expect(fake.records.deletes[0]?.table).toBe(sessions);

    const audit = fake.records.inserts.find((row) => row.table === auditLogs);
    expect(audit?.values).toMatchObject({
      actorId: ACTOR,
      action: 'user.disable',
      targetType: 'user',
      targetId: TARGET,
    });
    expect(fake.records.transactions).toBe(1);
  });

  it('enabling clears the flag without deleting sessions', async () => {
    fake.queue([{ id: TARGET, role: 'user' }], [], []);
    await setUserDisabled({ userId: TARGET, disabled: false });
    expect(fake.records.updates[0]?.set).toMatchObject({ disabledAt: null });
    expect(fake.records.deletes).toHaveLength(0);
    expect(
      fake.records.inserts.find((row) => row.table === auditLogs)?.values,
    ).toMatchObject({ action: 'user.enable' });
  });

  it('grant creates a paid period without a payment and audits it', async () => {
    fake.queue([{ code: 'pro_monthly' }], [{ id: TARGET }], [{ id: SUBSCRIPTION }], []);

    const result = await grantTemporaryPlan({
      userId: TARGET,
      planCode: 'pro_monthly',
      days: 14,
    });
    expect(result.subscriptionId).toBe(SUBSCRIPTION);
    expect(result.periodEnd.getTime()).toBeGreaterThan(Date.now());

    const inserted = fake.records.inserts.find((row) => row.table === subscriptions);
    expect(inserted?.values).toMatchObject({
      userId: TARGET,
      planCode: 'pro_monthly',
      status: 'active',
    });
    const values = inserted?.values as { currentPeriodStart: Date; currentPeriodEnd: Date };
    expect(values.currentPeriodEnd.getTime() - values.currentPeriodStart.getTime()).toBe(
      14 * 24 * 60 * 60 * 1000,
    );

    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'subscription.grant',
      targetType: 'subscription',
      targetId: SUBSCRIPTION,
    });
    expect(fake.records.inserts.some((row) => row.table === plans)).toBe(false);
  });

  it('rejects an inactive or missing plan before inserting', async () => {
    fake.queue([]);
    await expect(
      grantTemporaryPlan({ userId: TARGET, planCode: 'pro_yearly', days: 7 }),
    ).rejects.toMatchObject({ code: 'invalidInput' });
    expect(fake.records.inserts).toHaveLength(0);
  });

  it('returns a user detail without module content', async () => {
    fake.queue(
      [
        {
          id: TARGET,
          name: 'Sena',
          email: 'sena@example.com',
          role: 'user',
          disabledAt: null,
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      ],
      [{ period: '2026-11', unbooksUsed: 1, mentorMessagesUsed: 2, pagesProcessed: 3 }],
      [{ value: 4 }],
      [{ value: new Date('2026-11-19T00:00:00Z') }],
    );
    mocks.resolveActivePlan.mockResolvedValue({
      code: 'pro_monthly',
      byok: false,
      currentPeriodEnd: new Date('2026-12-01T00:00:00Z'),
    });

    await expect(getAdminUser(TARGET)).resolves.toMatchObject({
      id: TARGET,
      planCode: 'pro_monthly',
      unbookCount: 4,
      usage: { period: '2026-11', unbooksUsed: 1 },
    });
  });

  it('searchUsers returns at most 20 rows and rejects a bad cursor', async () => {
    const rows = Array.from({ length: 21 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      name: `User ${index}`,
      email: `user${index}@example.com`,
      role: 'user' as const,
      disabledAt: null,
      createdAt: new Date(Date.UTC(2026, 10, 20, 10, 0, index)),
    }));
    fake.queue(rows);
    const page = await searchUsers({ q: 'user' });
    expect(page.items).toHaveLength(20);
    expect(page.nextCursor).toBeTruthy();

    await expect(searchUsers({ cursor: 'not-a-cursor' })).rejects.toMatchObject({
      code: 'invalidInput',
    });
  });
});
