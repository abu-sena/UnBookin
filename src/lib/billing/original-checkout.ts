import 'server-only';
import { randomBytes } from 'node:crypto';
import { and, count, eq, gt } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { originals, payments, users } from '@/db/schema';
import type { NewPayment } from '@/db/schema';
import { BillingError } from '@/lib/billing/errors';
import {
  MAX_PENDING_ORDERS,
  PENDING_ORDER_WINDOW_MS,
  generateOrderId,
} from '@/lib/billing/checkout';
import { createSnapTransaction } from '@/lib/billing/midtrans';
import { getOriginalAccess, type OriginalAccess } from '@/lib/originals/access';

/**
 * E13-02 single-Original checkout. The amount always comes from
 * `originals.price_idr`; the client only chooses an Original. The order intent
 * is stored in `payments.ref_id` (the Original row id) and `kind = 'original'`,
 * so activation never trusts browser input.
 */

export type OriginalCheckoutDatabase = Pick<typeof db, 'select' | 'insert' | 'update'>;

export type CreateOriginalOrderOptions = {
  database?: OriginalCheckoutDatabase;
  now?: Date;
};

export type OriginalOrder = {
  orderId: string;
  token: string;
  redirectUrl: string;
};

/** Build the payment row from the stored Original row only; no caller amount. */
export function buildOriginalPaymentValues(
  original: { id: string; priceIdr: number; isPublished: boolean },
  userId: string,
  orderId: string,
): NewPayment {
  if (!original.isPublished) throw new BillingError('originalUnavailable');
  if (!Number.isSafeInteger(original.priceIdr) || original.priceIdr <= 0) {
    throw new BillingError('originalUnavailable');
  }
  return {
    userId,
    kind: 'original',
    refId: original.id,
    amountIdr: original.priceIdr,
    midtransOrderId: orderId,
    midtransStatus: 'pending',
  };
}

/** A plan with full Original access or an existing purchase blocks a new order. */
export function alreadyHasAccess(access: OriginalAccess): boolean {
  return access.reason === 'plan' || access.reason === 'purchase';
}

function firstCustomerName(name: string | null, email: string | null): string {
  const firstName = name?.trim().split(/\s+/).filter(Boolean)[0];
  if (firstName) return firstName;
  const localPart = email?.split('@')[0]?.trim();
  return localPart || 'Unbookin';
}

function buildOriginalFinishUrl(orderId: string, slug: string, appUrl?: string | null): string {
  const path = `/originals/${encodeURIComponent(slug)}?order=${encodeURIComponent(orderId)}`;
  const base = appUrl?.trim();
  if (!base) return path;
  try {
    return new URL(path, base).toString();
  } catch {
    return path;
  }
}

export async function createOriginalOrder(
  userId: string,
  originalId: string,
  options: CreateOriginalOrderOptions = {},
): Promise<OriginalOrder> {
  if (!z.uuid().safeParse(userId).success || !z.uuid().safeParse(originalId).success) {
    throw new BillingError('invalidInput');
  }
  const now = options.now ?? new Date();
  if (Number.isNaN(now.getTime())) throw new BillingError('invalidInput');
  const database = options.database ?? db;

  const [original] = await database
    .select({
      id: originals.id,
      slug: originals.slug,
      title: originals.title,
      priceIdr: originals.priceIdr,
      isPublished: originals.isPublished,
    })
    .from(originals)
    .where(and(eq(originals.id, originalId), eq(originals.isPublished, true)))
    .limit(1);

  if (!original) throw new BillingError('originalUnavailable');

  const access = await getOriginalAccess({ userId }, original.id);
  if (alreadyHasAccess(access)) throw new BillingError('originalAlreadyOwned');

  const windowStart = new Date(now.getTime() - PENDING_ORDER_WINDOW_MS);
  const [pending] = await database
    .select({ value: count() })
    .from(payments)
    .where(
      and(
        eq(payments.userId, userId),
        eq(payments.kind, 'original'),
        eq(payments.midtransStatus, 'pending'),
        gt(payments.createdAt, windowStart),
      ),
    );
  if (Number(pending?.value ?? 0) >= MAX_PENDING_ORDERS) {
    throw new BillingError('orderLimitReached');
  }

  const [user] = await database
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw new BillingError('invalidInput');

  const orderId = generateOrderId(now.getTime(), randomBytes(6));
  const values = buildOriginalPaymentValues(original, userId, orderId);
  await database.insert(payments).values(values).returning({ id: payments.id });

  try {
    const snap = await createSnapTransaction({
      orderId,
      grossAmount: original.priceIdr,
      planName: original.title,
      planCode: original.slug,
      customer: {
        firstName: firstCustomerName(user.name, user.email),
        email: user.email ?? '',
      },
      finishUrl: buildOriginalFinishUrl(orderId, original.slug, process.env.NEXT_PUBLIC_APP_URL),
    });
    return { orderId, token: snap.token, redirectUrl: snap.redirectUrl };
  } catch (error) {
    try {
      await database
        .update(payments)
        .set({ midtransStatus: 'failed' })
        .where(eq(payments.midtransOrderId, orderId));
    } catch {
      // Keep the original safe error; the stored intent can be reconciled later.
    }
    throw error instanceof BillingError ? error : new BillingError('midtransFailed');
  }
}
