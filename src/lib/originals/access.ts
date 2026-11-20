import 'server-only';
import { and, eq, isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { originalPurchases, originals, payments } from '@/db/schema';
import { resolveActivePlan } from '@/lib/billing/active-plan';

/**
 * E13-02 contract (M9; `m9-originals-core` implements the body). The ONLY place that decides whether a user may open
 * an Original's modules. Server-side only; `userId` always comes from `requireUser()`.
 */
export type OriginalAccessReason =
  /** Pro or Pro BYOK active plan (`resolveActivePlan`): every published Original is open. */
  | 'plan'
  /** A paid `original_purchases` row: lifetime access to that Original (decision 2026-11-20). */
  | 'purchase'
  /** Only the first `originals.sample_module_count` modules are open. */
  | 'sample'
  /** Unpublished (admins may still preview) or unknown Original. */
  | 'none';

export type OriginalAccess = {
  reason: OriginalAccessReason;
  /** True when every module is open (`plan`, `purchase`, or an admin preview). */
  full: boolean;
  /** Number of modules open from the start of the path (order index); `Infinity` when `full`. */
  openModuleCount: number;
};

export type OriginalAccessIdentity = {
  userId: string;
  role?: 'user' | 'admin';
};

const NONE: OriginalAccess = { reason: 'none', full: false, openModuleCount: 0 };

function fullAccess(reason: 'plan' | 'purchase'): OriginalAccess {
  return { reason, full: true, openModuleCount: Infinity };
}

/**
 * Decide access in this order: active plan with `originalsAccess = full`, then a
 * paid single purchase, then the free sample. Unpublished and unknown Originals
 * are `none`; an admin may preview every module of an existing Original.
 */
export async function getOriginalAccess(
  identity: OriginalAccessIdentity | null,
  originalId: string,
): Promise<OriginalAccess> {
  if (!z.uuid().safeParse(originalId).success) return NONE;

  const [original] = await db
    .select({
      id: originals.id,
      isPublished: originals.isPublished,
      sampleModuleCount: originals.sampleModuleCount,
    })
    .from(originals)
    .where(eq(originals.id, originalId))
    .limit(1);

  if (!original) return NONE;
  if (identity?.role === 'admin') return fullAccess('plan');
  if (!original.isPublished || !identity) return NONE;

  const activePlan = await resolveActivePlan(identity.userId);
  if (activePlan?.limits.originalsAccess === 'full') return fullAccess('plan');

  const [purchase] = await db
    .select({ id: originalPurchases.id })
    .from(originalPurchases)
    .innerJoin(payments, eq(payments.id, originalPurchases.paymentId))
    .where(
      and(
        eq(originalPurchases.userId, identity.userId),
        eq(originalPurchases.originalId, original.id),
        isNotNull(payments.paidAt),
      ),
    )
    .limit(1);
  if (purchase) return fullAccess('purchase');

  return {
    reason: 'sample',
    full: false,
    openModuleCount: Math.max(0, original.sampleModuleCount),
  };
}
