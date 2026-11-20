import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/db', async () => {
  const { fake } = await import('./fake-db');
  return { db: fake.db };
});
vi.mock('@/lib/auth/session', () => ({ requireAdmin: mocks.requireAdmin }));

import { auditLogs, interests, plans } from '@/db/schema';
import { fake } from './fake-db';
import { createInterest, createPlan, updatePlan } from '@/lib/admin/catalog';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const ADMIN = { id: ACTOR, role: 'admin' as const };
const INTEREST = '44444444-4444-4444-8444-444444444444';
const PLAN_ID = '55555555-5555-4555-8555-555555555555';

const limits = {
  unbooksPerMonth: 8,
  unbooksFairUse: 8,
  maxPagesPerSource: 500,
  maxFileMb: 100,
  mentorMessagesPerMonth: 300,
  originalsAccess: 'full' as const,
  modelTier: 'main' as const,
};

beforeEach(() => {
  fake.reset();
  mocks.requireAdmin.mockReset().mockResolvedValue(ADMIN);
});

describe('admin catalog', () => {
  it('refuses non-admins before writing', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('notFound'));
    await expect(
      createInterest({ slug: 'leadership', name: 'Leadership', colorToken: 'primary' }),
    ).rejects.toThrow('notFound');
    expect(fake.records.inserts).toHaveLength(0);
  });

  it('creates an interest with one audit row', async () => {
    fake.queue([{ id: INTEREST }], []);
    await expect(
      createInterest({ slug: 'leadership', name: 'Leadership', colorToken: 'primary' }),
    ).resolves.toEqual({ id: INTEREST });
    expect(fake.records.inserts.find((row) => row.table === interests)?.values).toMatchObject({
      slug: 'leadership',
      name: 'Leadership',
      isActive: true,
      sortOrder: 0,
    });
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'interest.create',
      targetType: 'interest',
      targetId: INTEREST,
    });
  });

  it('validates plan limits and keeps the plan code immutable', async () => {
    await expect(
      createPlan({
        code: 'pro_monthly',
        name: 'Pro',
        priceIdr: 59000,
        interval: 'month',
        limits: { ...limits, maxFileMb: 0 },
      }),
    ).rejects.toMatchObject({ code: 'invalidInput' });
    expect(fake.records.transactions).toBe(0);

    fake.queue([{ id: PLAN_ID, code: 'pro_monthly' }], []);
    await updatePlan({ id: PLAN_ID, priceIdr: 61000 });
    expect(fake.records.updates[0]?.table).toBe(plans);
    expect(fake.records.updates[0]?.set).toEqual({ priceIdr: 61000 });
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'plan.update',
      targetType: 'plan',
      meta: { code: 'pro_monthly', priceIdr: 61000, isActive: null },
    });

    fake.reset();
    await expect(
      updatePlan({ id: PLAN_ID, code: 'free', priceIdr: 0 } as never),
    ).rejects.toMatchObject({ code: 'invalidInput' });
    expect(fake.records.updates).toHaveLength(0);
  });
});
