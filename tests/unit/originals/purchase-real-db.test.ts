import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@/db/schema';

/**
 * REAL-DB integration for a single Original purchase. SKIPPED unless
 * ORIGINALS_DB_URL is set. Safety: the host must be 127.0.0.1/localhost and the
 * database name must include "test"; fixtures use fresh UUIDs and are removed.
 */
const URL_VALUE = process.env.ORIGINALS_DB_URL ?? '';

function assertLocalTestDatabase(value: string): void {
  const parsed = new URL(value);
  const host = parsed.hostname;
  const name = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!['127.0.0.1', 'localhost'].includes(host) || !name.includes('test')) {
    throw new Error('ORIGINALS_DB_URL must be a local database whose name includes "test".');
  }
}

const PAID_AT = new Date('2026-11-20T08:00:00.000Z');

describe.skipIf(!URL_VALUE)('Original purchase real-DB integration (isolated local DB)', () => {
  it('creates one purchase under concurrency and stays idempotent', async () => {
    assertLocalTestDatabase(URL_VALUE);
    const inherited = process.env.DATABASE_URL;
    if (inherited && inherited !== URL_VALUE) {
      throw new Error('DATABASE_URL must be unset or equal to ORIGINALS_DB_URL for this test.');
    }
    process.env.DATABASE_URL = URL_VALUE;

    const client = postgres(URL_VALUE, { prepare: false, max: 10 });
    const db = drizzle(client, { schema, casing: 'snake_case' });

    const userId = randomUUID();
    const interestId = randomUUID();
    const originalId = randomUUID();
    const paymentId = randomUUID();

    try {
      await db.insert(schema.users).values({
        id: userId,
        name: 'M9 Original Check',
        email: `m9-original-${randomUUID()}@example.test`,
      });
      await db.insert(schema.interests).values({
        id: interestId,
        slug: `m9-${randomUUID()}`,
        name: 'M9 Test',
        colorToken: 'accent',
      });
      await db.insert(schema.originals).values({
        id: originalId,
        slug: `m9-original-${randomUUID()}`,
        title: 'M9 Original',
        authorName: 'Tester',
        interestId,
        priceIdr: 129000,
        isPublished: true,
        sampleModuleCount: 1,
      });
      await db.insert(schema.payments).values({
        id: paymentId,
        userId,
        kind: 'original',
        refId: originalId,
        amountIdr: 129000,
        midtransOrderId: `UB-${randomUUID()}`,
        midtransStatus: 'pending',
      });

      const { grantOriginalPurchase } = await import('@/lib/billing/subscriptions');
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          db.transaction((tx) => grantOriginalPurchase(tx, paymentId, PAID_AT)),
        ),
      );

      expect(results.filter((result) => result.applied)).toHaveLength(1);
      expect(results.filter((result) => !result.applied)).toHaveLength(4);

      const purchases = await db
        .select()
        .from(schema.originalPurchases)
        .where(eq(schema.originalPurchases.paymentId, paymentId));
      expect(purchases).toHaveLength(1);
      expect(purchases[0]).toMatchObject({ userId, originalId, paymentId });

      const [payment] = await db
        .select()
        .from(schema.payments)
        .where(eq(schema.payments.id, paymentId));
      expect(payment?.midtransStatus).toBe('paid');
      expect(payment?.paidAt?.toISOString()).toBe(PAID_AT.toISOString());

      const subscriptions = await db
        .select()
        .from(schema.subscriptions)
        .where(eq(schema.subscriptions.userId, userId));
      expect(subscriptions).toHaveLength(0);

      await expect(
        db.transaction((tx) => grantOriginalPurchase(tx, paymentId, PAID_AT)),
      ).resolves.toEqual({ applied: false });
      const stillOne = await db
        .select()
        .from(schema.originalPurchases)
        .where(eq(schema.originalPurchases.paymentId, paymentId));
      expect(stillOne).toHaveLength(1);
    } finally {
      await db.delete(schema.originalPurchases).where(eq(schema.originalPurchases.userId, userId));
      await db.delete(schema.payments).where(eq(schema.payments.userId, userId));
      await db.delete(schema.originals).where(eq(schema.originals.id, originalId));
      await db.delete(schema.interests).where(eq(schema.interests.id, interestId));
      await db.delete(schema.users).where(eq(schema.users.id, userId));
      await client.end({ timeout: 5 });
    }
  });
});
