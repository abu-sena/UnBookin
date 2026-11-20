import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { grantOriginalPurchase, type BillingTransaction } from '@/lib/billing/subscriptions';
import { originalPurchases, originals, payments, subscriptions } from '@/db/schema';

const PAYMENT_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const ORIGINAL_ID = '33333333-3333-4333-8333-333333333333';
const PAID_AT = new Date('2026-11-20T08:00:00.000Z');

type State = {
  payment: Record<string, unknown> | null;
  original: Record<string, unknown> | null;
  purchases: Array<Record<string, unknown>>;
  insertedTables: unknown[];
};

function pendingPayment(overrides: Record<string, unknown> = {}) {
  return {
    id: PAYMENT_ID,
    userId: USER_ID,
    kind: 'original',
    refId: ORIGINAL_ID,
    midtransStatus: 'pending',
    paidAt: null,
    ...overrides,
  };
}

function fakeTx(state: State): BillingTransaction {
  const rowsFor = (table: unknown): unknown[] => {
    if (table === payments) return state.payment ? [state.payment] : [];
    if (table === originals) return state.original ? [state.original] : [];
    if (table === originalPurchases) return [...state.purchases];
    return [];
  };

  const tx = {
    select: () => ({
      from: (table: unknown) => {
        const rows = rowsFor(table);
        const end = { limit: async () => rows };
        return { where: () => ({ ...end, for: () => end }) };
      },
    }),
    insert: (table: unknown) => ({
      values: async (values: Record<string, unknown>) => {
        state.insertedTables.push(table);
        if (table === originalPurchases) {
          state.purchases.push({ id: `purchase-${state.purchases.length + 1}`, ...values });
        }
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          if (table === payments && state.payment) Object.assign(state.payment, values);
        },
      }),
    }),
  };
  return tx as unknown as BillingTransaction;
}

let state: State;

beforeEach(() => {
  state = {
    payment: pendingPayment(),
    original: { id: ORIGINAL_ID },
    purchases: [],
    insertedTables: [],
  };
});

describe('grantOriginalPurchase', () => {
  it('creates exactly one purchase for duplicate notifications and never a subscription', async () => {
    const results = [];
    for (let index = 0; index < 3; index += 1) {
      results.push(await grantOriginalPurchase(fakeTx(state), PAYMENT_ID, PAID_AT));
    }

    expect(results[0]).toEqual({ applied: true });
    expect(results.slice(1)).toEqual([{ applied: false }, { applied: false }]);
    expect(state.purchases).toHaveLength(1);
    expect(state.purchases[0]).toMatchObject({
      userId: USER_ID,
      originalId: ORIGINAL_ID,
      paymentId: PAYMENT_ID,
    });
    expect(state.payment?.midtransStatus).toBe('paid');
    expect(state.payment?.paidAt).toBe(PAID_AT);
    expect(state.insertedTables).not.toContain(subscriptions);
  });

  it('rejects a paid subscription payment', async () => {
    state.payment = pendingPayment({ kind: 'subscription' });

    await expect(grantOriginalPurchase(fakeTx(state), PAYMENT_ID, PAID_AT)).rejects.toMatchObject({
      code: 'invalidInput',
    });
    expect(state.purchases).toHaveLength(0);
  });

  it('rejects an unknown payment', async () => {
    state.payment = null;

    await expect(grantOriginalPurchase(fakeTx(state), PAYMENT_ID, PAID_AT)).rejects.toMatchObject({
      code: 'paymentNotFound',
    });
  });

  it('rejects a payment whose Original no longer exists', async () => {
    state.original = null;

    await expect(grantOriginalPurchase(fakeTx(state), PAYMENT_ID, PAID_AT)).rejects.toMatchObject({
      code: 'originalUnavailable',
    });
    expect(state.purchases).toHaveLength(0);
    expect(state.payment?.midtransStatus).toBe('pending');
  });
});
