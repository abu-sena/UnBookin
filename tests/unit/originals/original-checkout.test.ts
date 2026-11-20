import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  getOriginalAccess: vi.fn(),
}));

vi.mock('@/lib/originals/access', () => ({
  getOriginalAccess: mocks.getOriginalAccess,
}));

import { BillingError } from '@/lib/billing/errors';
import {
  alreadyHasAccess,
  buildOriginalPaymentValues,
  createOriginalOrder,
  type OriginalCheckoutDatabase,
} from '@/lib/billing/original-checkout';
import { MAX_PENDING_ORDERS } from '@/lib/billing/checkout';
import { createRecordingDatabase } from '../library/recording-db';

const USER_ID = '8f9e3f1e-5d2a-4c6e-9b4d-1a2b3c4d5e6f';
const ORIGINAL_ID = '11111111-2222-4333-8444-555555555555';
const SERVER_KEY = 'SB-Mid-server-original-test';
const NOW = new Date('2026-11-20T08:00:00.000Z');

const originalRow = {
  id: ORIGINAL_ID,
  slug: 'fokus-dalam',
  title: 'Fokus Dalam',
  priceIdr: 129000,
  isPublished: true,
};

const savedEnv = {
  MIDTRANS_SERVER_KEY: process.env.MIDTRANS_SERVER_KEY,
  MIDTRANS_SNAP_URL: process.env.MIDTRANS_SNAP_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
};

beforeEach(() => {
  process.env.MIDTRANS_SERVER_KEY = SERVER_KEY;
  process.env.MIDTRANS_SNAP_URL = 'https://midtrans.test/snap/v1/transactions';
  process.env.NEXT_PUBLIC_APP_URL = 'https://unbookin.test';
  mocks.getOriginalAccess.mockReset();
  mocks.getOriginalAccess.mockResolvedValue({ reason: 'sample', full: false, openModuleCount: 1 });
});

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.unstubAllGlobals();
});

function databaseWith(results: unknown[][]): {
  database: OriginalCheckoutDatabase;
  queries: ReturnType<typeof createRecordingDatabase>['queries'];
} {
  const { database, queries } = createRecordingDatabase(results);
  return { database: database as unknown as OriginalCheckoutDatabase, queries };
}

function snapOk(): ReturnType<typeof vi.fn> {
  return vi.fn(
    async () =>
      new Response(JSON.stringify({ token: 'tok-original', redirect_url: 'https://snap.test/tok-original' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
  );
}

async function codeOf(action: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await action();
  } catch (error) {
    return error instanceof BillingError ? error.code : undefined;
  }
}

describe('buildOriginalPaymentValues', () => {
  it('takes the amount and id from the Original row, never the caller', () => {
    const values = buildOriginalPaymentValues(originalRow, USER_ID, 'UB-1');
    expect(values).toEqual({
      userId: USER_ID,
      kind: 'original',
      refId: ORIGINAL_ID,
      amountIdr: 129000,
      midtransOrderId: 'UB-1',
      midtransStatus: 'pending',
    });
  });

  it('refuses an unpublished or zero-priced Original', () => {
    expect(() =>
      buildOriginalPaymentValues({ ...originalRow, isPublished: false }, USER_ID, 'UB-1'),
    ).toThrow(BillingError);
    expect(() =>
      buildOriginalPaymentValues({ ...originalRow, priceIdr: 0 }, USER_ID, 'UB-1'),
    ).toThrow(BillingError);
  });
});

describe('alreadyHasAccess', () => {
  it('blocks plan and purchase access only', () => {
    expect(alreadyHasAccess({ reason: 'plan', full: true, openModuleCount: Infinity })).toBe(true);
    expect(alreadyHasAccess({ reason: 'purchase', full: true, openModuleCount: Infinity })).toBe(
      true,
    );
    expect(alreadyHasAccess({ reason: 'sample', full: false, openModuleCount: 1 })).toBe(false);
    expect(alreadyHasAccess({ reason: 'none', full: false, openModuleCount: 0 })).toBe(false);
  });
});

describe('createOriginalOrder', () => {
  it('stores an original order from the row and returns the Snap token', async () => {
    const fetcher = snapOk();
    vi.stubGlobal('fetch', fetcher);
    const { database, queries } = databaseWith([
      [originalRow],
      [{ value: 0 }],
      [{ name: 'Siti Aminah', email: 'siti@example.com' }],
      [{ id: 'pay-original' }],
    ]);

    const result = await createOriginalOrder(USER_ID, ORIGINAL_ID, { database, now: NOW });

    expect(result.token).toBe('tok-original');
    expect(result.redirectUrl).toBe('https://snap.test/tok-original');
    expect(result.orderId).toMatch(/^UB-/);

    const insert = queries.find((query) => query.sql.startsWith('insert into "payments"'));
    expect(insert?.params).toEqual(
      expect.arrayContaining([
        USER_ID,
        'original',
        ORIGINAL_ID,
        129000,
        result.orderId,
        'pending',
      ]),
    );

    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(process.env.MIDTRANS_SNAP_URL);
    const body = JSON.parse(String(init.body)) as {
      transaction_details: { order_id: string; gross_amount: number };
      item_details: Array<{ name: string; price: number; id?: string }>;
      callbacks: { finish: string };
    };
    expect(body.transaction_details).toEqual({
      order_id: result.orderId,
      gross_amount: 129000,
    });
    expect(body.item_details[0]).toMatchObject({ name: 'Fokus Dalam', price: 129000 });
    expect(body.callbacks.finish).toContain('/originals/fokus-dalam?order=');
  });

  it('refuses to sell to a user who already has plan or purchase access', async () => {
    mocks.getOriginalAccess.mockResolvedValue({
      reason: 'purchase',
      full: true,
      openModuleCount: Infinity,
    });
    const fetcher = snapOk();
    vi.stubGlobal('fetch', fetcher);
    const { database, queries } = databaseWith([[originalRow]]);

    expect(await codeOf(() => createOriginalOrder(USER_ID, ORIGINAL_ID, { database, now: NOW }))).toBe(
      'originalAlreadyOwned',
    );
    expect(queries).toHaveLength(1);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('stops at the shared pending-order limit', async () => {
    const fetcher = snapOk();
    vi.stubGlobal('fetch', fetcher);
    const { database, queries } = databaseWith([
      [originalRow],
      [{ value: MAX_PENDING_ORDERS }],
    ]);

    expect(await codeOf(() => createOriginalOrder(USER_ID, ORIGINAL_ID, { database, now: NOW }))).toBe(
      'orderLimitReached',
    );
    expect(fetcher).not.toHaveBeenCalled();
    expect(queries[1]?.sql).toContain('count(*)');
    expect(queries[1]?.params).toContain('original');
    expect(queries[1]?.params).toContain('pending');
  });

  it('rejects an unknown, unpublished or malformed Original', async () => {
    const { database } = databaseWith([[]]);
    expect(await codeOf(() => createOriginalOrder(USER_ID, ORIGINAL_ID, { database, now: NOW }))).toBe(
      'originalUnavailable',
    );

    const invalid = databaseWith([]);
    expect(await codeOf(() => createOriginalOrder(USER_ID, 'not-a-uuid', { database: invalid.database }))).toBe(
      'invalidInput',
    );
    expect(invalid.queries).toHaveLength(0);
  });

  it('rejects a missing user before calling Snap', async () => {
    const fetcher = snapOk();
    vi.stubGlobal('fetch', fetcher);
    const { database } = databaseWith([[originalRow], [{ value: 0 }], []]);

    expect(await codeOf(() => createOriginalOrder(USER_ID, ORIGINAL_ID, { database, now: NOW }))).toBe(
      'invalidInput',
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('marks the order failed when Snap fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('network down');
      }),
    );
    const { database, queries } = databaseWith([
      [originalRow],
      [{ value: 0 }],
      [{ name: 'Siti', email: 'siti@example.com' }],
      [{ id: 'pay-original' }],
      [],
    ]);

    expect(await codeOf(() => createOriginalOrder(USER_ID, ORIGINAL_ID, { database, now: NOW }))).toBe(
      'midtransUnavailable',
    );
    const update = queries.find((query) => query.sql.startsWith('update "payments"'));
    expect(update?.params).toContain('failed');
  });
});
