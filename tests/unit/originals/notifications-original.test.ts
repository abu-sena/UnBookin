import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => {
  const state = {
    payment: null as Record<string, unknown> | null,
    updates: [] as Array<Record<string, unknown>>,
    purchases: [] as Array<Record<string, unknown>>,
    grantCalls: [] as string[],
    applyCalls: [] as string[],
  };

  const chain = (rows: unknown[]) => {
    const value: Record<string, unknown> = {};
    value.from = () => value;
    value.where = () => value;
    value.for = () => value;
    value.limit = async () => rows;
    return value;
  };

  const tx = {
    select: () => chain(state.payment ? [state.payment] : []),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        state.updates.push(values);
        if (state.payment) Object.assign(state.payment, values);
        return { where: async () => undefined };
      },
    }),
  };

  return { state, chain, tx };
});

vi.mock('@/db', () => ({
  db: {
    select: () => mocks.chain(mocks.state.payment ? [mocks.state.payment] : []),
    transaction: async (callback: (tx: unknown) => Promise<unknown>) => callback(mocks.tx),
  },
}));

vi.mock('@/lib/billing/subscriptions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/billing/subscriptions')>();
  return {
    ...actual,
    applyPaidPayment: vi.fn(async (_tx: unknown, paymentId: string) => {
      mocks.state.applyCalls.push(paymentId);
      return { applied: true };
    }),
    grantOriginalPurchase: vi.fn(async (_tx: unknown, paymentId: string) => {
      mocks.state.grantCalls.push(paymentId);
      const payment = mocks.state.payment;
      if (!payment) return { applied: false };
      if (payment.paidAt || payment.midtransStatus === 'paid') return { applied: false };
      payment.midtransStatus = 'paid';
      payment.paidAt = new Date();
      mocks.state.purchases.push({ paymentId, originalId: payment.refId });
      return { applied: true };
    }),
  };
});

import { processMidtransNotification } from '@/lib/billing/notifications';

const SERVER_KEY = 'SB-Mid-server-original-webhook';
const ORDER_ID = 'UB-original-order1';
const PAYMENT_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const ORIGINAL_ID = '33333333-3333-4333-8333-333333333333';
const AMOUNT = 129000;

function signed(fields: Record<string, unknown>): Record<string, unknown> {
  const orderId = String(fields.order_id ?? ORDER_ID);
  const statusCode = String(fields.status_code ?? '200');
  const grossAmount = String(fields.gross_amount ?? `${AMOUNT}.00`);
  const signature = createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${SERVER_KEY}`)
    .digest('hex');
  return {
    ...fields,
    order_id: orderId,
    status_code: statusCode,
    gross_amount: grossAmount,
    signature_key: signature,
  };
}

beforeEach(() => {
  process.env.MIDTRANS_SERVER_KEY = SERVER_KEY;
  mocks.state.payment = {
    id: PAYMENT_ID,
    userId: USER_ID,
    kind: 'original',
    refId: ORIGINAL_ID,
    amountIdr: AMOUNT,
    midtransStatus: 'pending',
    paidAt: null,
    paymentType: null,
    raw: null,
  };
  mocks.state.updates = [];
  mocks.state.purchases = [];
  mocks.state.grantCalls = [];
  mocks.state.applyCalls = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('original payments in the webhook', () => {
  it('creates exactly one purchase for three duplicate settlement notifications', async () => {
    const body = signed({
      transaction_status: 'settlement',
      settlement_time: '2026-11-20 15:00:00',
      payment_type: 'bank_transfer',
    });

    for (let index = 0; index < 3; index += 1) {
      await expect(processMidtransNotification(body)).resolves.toEqual({ status: 200 });
    }

    expect(mocks.state.grantCalls).toEqual([PAYMENT_ID, PAYMENT_ID, PAYMENT_ID]);
    expect(mocks.state.applyCalls).toHaveLength(0);
    expect(mocks.state.purchases).toHaveLength(1);
    expect(mocks.state.purchases[0]).toMatchObject({
      paymentId: PAYMENT_ID,
      originalId: ORIGINAL_ID,
    });
    expect(mocks.state.payment?.midtransStatus).toBe('paid');
  });

  it('never grants access on an amount mismatch', async () => {
    const body = signed({
      transaction_status: 'settlement',
      gross_amount: `${AMOUNT - 1000}.00`,
    });

    await expect(processMidtransNotification(body)).resolves.toEqual({ status: 200 });
    expect(mocks.state.grantCalls).toHaveLength(0);
    expect(mocks.state.purchases).toHaveLength(0);
    expect(mocks.state.payment?.midtransStatus).toBe('amount_mismatch');
  });

  it('keeps routing subscription payments to applyPaidPayment', async () => {
    mocks.state.payment = {
      ...mocks.state.payment,
      kind: 'subscription',
      refId: '44444444-4444-4444-8444-444444444444',
    };

    await expect(
      processMidtransNotification(signed({ transaction_status: 'settlement' })),
    ).resolves.toEqual({ status: 200 });
    expect(mocks.state.applyCalls).toEqual([PAYMENT_ID]);
    expect(mocks.state.grantCalls).toHaveLength(0);
  });
});
