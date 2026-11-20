'use server';

import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { modules, originals } from '@/db/schema';
import { requireUser } from '@/lib/auth/session';
import {
  BillingError,
  toBillingErrorCode,
  type BillingErrorCode,
} from '@/lib/billing/errors';
import {
  createOriginalOrder,
  type OriginalOrder,
} from '@/lib/billing/original-checkout';
import { getOriginalAccess, type OriginalAccess } from '@/lib/originals/access';

/**
 * Server Actions for E13-02. `requireUser` runs first, inputs are strict Zod
 * objects, and only safe billing codes cross the boundary.
 */

const originalInputSchema = z.strictObject({ originalId: z.uuid() });

export type OriginalActionFailure = { ok: false; error: BillingErrorCode };
export type StartOriginalCheckoutResult =
  | { ok: true; data: OriginalOrder }
  | OriginalActionFailure;
export type GetOriginalAccessResult =
  | { ok: true; data: OriginalAccess }
  | OriginalActionFailure;
export type StartOriginalResult =
  | { ok: true; data: { moduleId: string } }
  | OriginalActionFailure;

function failure(error: unknown): OriginalActionFailure {
  return { ok: false, error: toBillingErrorCode(error) };
}

export async function startOriginalCheckout(input: unknown): Promise<StartOriginalCheckoutResult> {
  const user = await requireUser('/originals');
  const parsed = originalInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalidInput' };

  try {
    const order = await createOriginalOrder(user.id, parsed.data.originalId);
    return { ok: true, data: order };
  } catch (error) {
    return failure(error);
  }
}

export async function getOriginalAccessForMe(input: unknown): Promise<GetOriginalAccessResult> {
  const user = await requireUser('/originals');
  const parsed = originalInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalidInput' };

  try {
    const access = await getOriginalAccess(
      { userId: user.id, role: user.role },
      parsed.data.originalId,
    );
    return { ok: true, data: access };
  } catch (error) {
    return failure(error);
  }
}

export async function startOriginal(input: unknown): Promise<StartOriginalResult> {
  const user = await requireUser('/originals');
  const parsed = originalInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalidInput' };

  try {
    const access = await getOriginalAccess(
      { userId: user.id, role: user.role },
      parsed.data.originalId,
    );
    if (access.reason === 'none') throw new BillingError('originalUnavailable');
    if (!access.full && access.openModuleCount <= 0) {
      throw new BillingError('originalUnavailable');
    }

    const [original] = await db
      .select({ unbookId: originals.unbookId })
      .from(originals)
      .where(eq(originals.id, parsed.data.originalId))
      .limit(1);
    if (!original?.unbookId) throw new BillingError('originalUnavailable');

    const [first] = await db
      .select({ id: modules.id })
      .from(modules)
      .where(eq(modules.unbookId, original.unbookId))
      .orderBy(asc(modules.sortOrder), asc(modules.id))
      .limit(1);
    if (!first) throw new BillingError('originalUnavailable');

    return { ok: true, data: { moduleId: first.id } };
  } catch (error) {
    return failure(error);
  }
}
