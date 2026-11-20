import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { notificationPrefs } from '@/db/schema';
import type { EmailKind } from './types';

export type EmailPrefs = {
  emailReviewDue: boolean;
  emailStreakRisk: boolean;
  emailWeeklySummary: boolean;
  emailUnbookReady: boolean;
  emailRenewal: boolean;
};

/** Missing row means defaults: every email is on. */
export const DEFAULT_EMAIL_PREFS: EmailPrefs = {
  emailReviewDue: true,
  emailStreakRisk: true,
  emailWeeklySummary: true,
  emailUnbookReady: true,
  emailRenewal: true,
};

const PREF_FIELD = {
  unbook_ready: 'emailUnbookReady',
  review_due: 'emailReviewDue',
  streak_risk: 'emailStreakRisk',
  weekly_summary: 'emailWeeklySummary',
  renewal_reminder: 'emailRenewal',
} as const satisfies Record<EmailKind, keyof EmailPrefs>;

export function emailKindEnabled(prefs: EmailPrefs, kind: EmailKind): boolean {
  return prefs[PREF_FIELD[kind]];
}

export async function loadEmailPrefs(userId: string): Promise<EmailPrefs> {
  const [row] = await db
    .select({
      emailReviewDue: notificationPrefs.emailReviewDue,
      emailStreakRisk: notificationPrefs.emailStreakRisk,
      emailWeeklySummary: notificationPrefs.emailWeeklySummary,
      emailUnbookReady: notificationPrefs.emailUnbookReady,
      emailRenewal: notificationPrefs.emailRenewal,
    })
    .from(notificationPrefs)
    .where(eq(notificationPrefs.userId, userId))
    .limit(1);
  return row ?? DEFAULT_EMAIL_PREFS;
}
