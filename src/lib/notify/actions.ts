'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { notificationPrefs, notifications } from '@/db/schema';
import { requireUser } from '@/lib/auth/session';
import { loadEmailPrefs, type EmailPrefs } from './prefs';

export type NotifyActionFailure = {
  ok: false;
  error: 'invalidInput' | 'notFound' | 'unexpected';
};

const markReadSchema = z.strictObject({ id: z.uuid() });

const updatePrefsSchema = z
  .strictObject({
    emailReviewDue: z.boolean().optional(),
    emailStreakRisk: z.boolean().optional(),
    emailWeeklySummary: z.boolean().optional(),
    emailUnbookReady: z.boolean().optional(),
    emailRenewal: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

/** Marks one notification read; an id that is not the caller's is `notFound`. */
export async function markRead(input: unknown): Promise<{ ok: true } | NotifyActionFailure> {
  const user = await requireUser('/home');
  const parsed = markReadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalidInput' };
  try {
    const [row] = await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, parsed.data.id), eq(notifications.userId, user.id)))
      .returning({ id: notifications.id });
    return row ? { ok: true } : { ok: false, error: 'notFound' };
  } catch {
    return { ok: false, error: 'unexpected' };
  }
}

export async function markAllRead(): Promise<{ ok: true } | NotifyActionFailure> {
  const user = await requireUser('/home');
  try {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    return { ok: true };
  } catch {
    return { ok: false, error: 'unexpected' };
  }
}

export type UpdatePrefsResult =
  | { ok: true; data: EmailPrefs }
  | NotifyActionFailure;

export async function updateNotificationPrefs(input: unknown): Promise<UpdatePrefsResult> {
  const user = await requireUser('/settings');
  const parsed = updatePrefsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalidInput' };
  try {
    await db
      .insert(notificationPrefs)
      .values({ userId: user.id, ...parsed.data })
      .onConflictDoUpdate({ target: notificationPrefs.userId, set: parsed.data });
    return { ok: true, data: await loadEmailPrefs(user.id) };
  } catch {
    return { ok: false, error: 'unexpected' };
  }
}
