'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { byokModelPrefs, byokModels } from '@/db/schema';
import { requireUser } from '@/lib/auth/session';
import { resolveActivePlan } from '@/lib/billing/active-plan';
import { SourceError, toSourceErrorCode, type SourceErrorCode } from '@/lib/sources/errors';
import {
  getByokModelOptionsForUser,
  type ByokModelOptions,
} from './model-prefs';
import {
  deleteKey,
  getKeyStatus,
  loadPlainKey,
  markVerified,
  saveKey,
  type ByokKeyStatus,
} from './store';
import { looksLikeOpenRouterKey, testKey, type KeyTestResult } from './verify';

/**
 * Server Actions for E12. `requireUser` always runs first (outside any
 * try/catch) and identity comes from the session only. Results never carry a
 * key, ciphertext, IV, tag or vendor detail — only `last4` and safe codes.
 */

const manualKeySchema = z.strictObject({
  key: z.string().trim().min(20).max(512).refine(looksLikeOpenRouterKey),
});

export type ByokActionFailure = { ok: false; error: SourceErrorCode };
export type ConnectManualKeyResult =
  | { ok: true; data: { last4: string; status: Exclude<KeyTestResult, 'invalid'> } }
  | ByokActionFailure;
export type RetestByokResult =
  { ok: true; data: { status: Exclude<KeyTestResult, 'invalid'> } } | ByokActionFailure;
export type DisconnectByokResult = { ok: true } | ByokActionFailure;
export type GetByokStatusResult = { ok: true; data: ByokKeyStatus } | ByokActionFailure;

function failure(error: unknown): ByokActionFailure {
  return { ok: false, error: toSourceErrorCode(error) };
}

export async function connectManualKey(input: unknown): Promise<ConnectManualKeyResult> {
  const user = await requireUser('/settings/model-ai');
  const parsed = manualKeySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalidInput' };

  try {
    const result = await testKey(parsed.data.key);
    if (result === 'invalid') throw new SourceError('byokKeyRejected');
    const identity = { userId: user.id };
    const { last4 } = await saveKey(identity, parsed.data.key, 'manual');
    if (result === 'ok') await markVerified(identity);
    return { ok: true, data: { last4, status: result } };
  } catch (error) {
    return failure(error);
  }
}

export async function disconnectByok(): Promise<DisconnectByokResult> {
  const user = await requireUser('/settings/model-ai');
  try {
    await deleteKey({ userId: user.id });
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

export async function retestByok(): Promise<RetestByokResult> {
  const user = await requireUser('/settings/model-ai');
  try {
    const plainKey = await loadPlainKey(user.id);
    if (!plainKey) throw new SourceError('byokKeyMissing');
    const result = await testKey(plainKey);
    if (result === 'invalid') throw new SourceError('byokKeyRejected');
    if (result === 'ok') await markVerified({ userId: user.id });
    return { ok: true, data: { status: result } };
  } catch (error) {
    return failure(error);
  }
}

export async function getByokStatus(): Promise<GetByokStatusResult> {
  const user = await requireUser('/settings/model-ai');
  try {
    return { ok: true, data: await getKeyStatus({ userId: user.id }) };
  } catch (error) {
    return failure(error);
  }
}

const modelPrefSchema = z.strictObject({
  category: z.enum(['module_writing', 'mentor']),
  byokModelId: z.uuid().nullable(),
});

export type GetByokModelOptionsResult =
  | { ok: true; data: ByokModelOptions }
  | ByokActionFailure;
export type SetByokModelPrefResult = { ok: true } | ByokActionFailure;

/** E12 AC5: active admin-allowed models per category plus the user's current pick. */
export async function getByokModelOptions(): Promise<GetByokModelOptionsResult> {
  const user = await requireUser('/settings/model-ai');
  try {
    return { ok: true, data: await getByokModelOptionsForUser(user.id) };
  } catch (error) {
    return failure(error);
  }
}

/**
 * E12 AC5: only a BYOK plan can choose, and the chosen model must still be
 * active in that category. `null` clears the pick and falls back to config.
 */
export async function setByokModelPref(input: unknown): Promise<SetByokModelPrefResult> {
  const user = await requireUser('/settings/model-ai');
  const parsed = modelPrefSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalidInput' };

  try {
    const plan = await resolveActivePlan(user.id);
    if (!plan?.byok) throw new SourceError('invalidInput');

    await db.transaction(async (tx) => {
      if (parsed.data.byokModelId === null) {
        await tx
          .delete(byokModelPrefs)
          .where(
            and(
              eq(byokModelPrefs.userId, user.id),
              eq(byokModelPrefs.category, parsed.data.category),
            ),
          );
        return;
      }

      const [model] = await tx
        .select({ id: byokModels.id })
        .from(byokModels)
        .where(
          and(
            eq(byokModels.id, parsed.data.byokModelId),
            eq(byokModels.category, parsed.data.category),
            eq(byokModels.isActive, true),
          ),
        )
        .limit(1);
      if (!model) throw new SourceError('invalidInput');

      await tx
        .insert(byokModelPrefs)
        .values({
          userId: user.id,
          category: parsed.data.category,
          byokModelId: model.id,
        })
        .onConflictDoUpdate({
          target: [byokModelPrefs.userId, byokModelPrefs.category],
          set: { byokModelId: model.id, updatedAt: new Date() },
        });
    });

    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}
