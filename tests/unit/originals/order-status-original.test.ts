import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  state: {
    rows: [] as unknown[][],
    applyCalls: [] as Array<{ orderId: string; expectedUserId?: string }>,
  },
}));

vi.mock('@/db', () => {
  const chain = (rows: unknown[]) => {
    const value: Record<string, unknown> = {};
    value.from = () => value;
    value.where = () => value;
    value.limit = async () => rows;
    return value;
  };
  return { db: { select: () => chain(mocks.state.rows.shift() ?? []) } };
});

vi.mock('@/lib/billing/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/billing/notifications')>();
  return {
    ...actual,
    applyVerifiedNotification: vi.fn(
      async (_record: unknown, data: { order_id: string }, options?: { expectedUserId?: string }) => {
        mocks.state.applyCalls.push({
          orderId: data.order_id,
          expectedUserId: options?.expectedUserId,
        });
        return { status: 200 };
      },
    ),
  };
});

import { syncOrderStatus } from '@/lib/billing/order-status';

const SERVER_KEY = 'SB-Mid-server-original-status';
const ORDER_ID = 'UB-original-status1';
const PAYMENT_ID = '11111111-1111-4111-8111-111111111111';
const ORIGINAL_ID = '33333333-3333-4333-8333-333333333333';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const API_BASE = 'https://midtrans.test';
const PAID_AT = new Date('2026-11-20T08:00:00.000Z');
const SLUG = 'fokus-dalam';

const pendingPayment = {
  id: PAYMENT_ID,
  kind: 'original',
  refId: ORIGINAL_ID,
  amountIdr: 129000,
  midtransStatus: 'pending',
  paidAt: null,
};

function signedStatus(fields: Record<string, unknown>): Record<string, unknown> {
  const orderId = String(fields.order_id ?? ORDER_ID);
  const statusCode = String(fields.status_code ?? '200');
  const grossAmount = String(fields.gross_amount ?? '129000.00');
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
  process.env.MIDTRANS_API_URL = API_BASE;
  process.env.MIDTRANS_IS_PRODUCTION = 'false';
  mocks.state.rows = [];
  mocks.state.applyCalls = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('syncOrderStatus for an Original order', () => {
  it('returns the paid order with its original slug and no Midtrans call', async () => {
    mocks.state.rows = [
      [{ ...pendingPayment, midtransStatus: 'paid', paidAt: PAID_AT }],
      [{ slug: SLUG }],
    ];
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const view = await syncOrderStatus({ userId: USER_ID }, ORDER_ID);

    expect(view).toEqual({
      orderId: ORDER_ID,
      status: 'paid',
      planCode: 'free',
      amountIdr: 129000,
      originalSlug: SLUG,
      paidAt: PAID_AT.toISOString(),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('checks Midtrans and applies a pending Original order', async () => {
    mocks.state.rows = [
      [pendingPayment],
      [{ slug: SLUG }],
      [{ midtransStatus: 'paid', paidAt: PAID_AT }],
    ];
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify(
            signedStatus({
              transaction_status: 'settlement',
              settlement_time: '2026-11-20 15:00:00',
            }),
          ),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const view = await syncOrderStatus({ userId: USER_ID }, ORDER_ID);

    expect(view.status).toBe('paid');
    expect(view.originalSlug).toBe(SLUG);
    expect(mocks.state.applyCalls).toEqual([{ orderId: ORDER_ID, expectedUserId: USER_ID }]);
    const [url] = fetchMock.mock.calls[0] as unknown as [string];
    expect(url).toBe(`${API_BASE}/v2/${encodeURIComponent(ORDER_ID)}/status`);
  });

  it('rejects an original order whose Original row is gone', async () => {
    mocks.state.rows = [[pendingPayment], []];

    await expect(syncOrderStatus({ userId: USER_ID }, ORDER_ID)).rejects.toMatchObject({
      code: 'paymentNotFound',
    });
  });
});
