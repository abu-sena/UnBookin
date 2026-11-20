import { z } from 'zod';

/**
 * M9 contract (E14) shared by the notification core, the game/generation hooks and the bell UI.
 * `data` carries ids and numbers only; visible text always comes from `messages/id.json`
 * (`notifications.<kind>`), so no user-written content is stored or emailed verbatim.
 */
export const NOTIFICATION_KINDS = [
  'unbook_ready',
  'review_due',
  'streak_risk',
  'weekly_summary',
  'renewal_reminder',
  'badge_earned',
  'level_up',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Kinds that may also send an email (E14-01); the rest are in-app only (E14-02). */
export const EMAIL_KINDS = [
  'unbook_ready',
  'review_due',
  'streak_risk',
  'weekly_summary',
  'renewal_reminder',
] as const satisfies readonly NotificationKind[];

export type EmailKind = (typeof EMAIL_KINDS)[number];

const uuid = z.uuid();
const count = z.number().int().min(0);

export const notificationEventSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('unbook_ready'), unbookId: uuid }),
  z.strictObject({ kind: z.literal('review_due'), localDate: z.iso.date(), dueCount: count }),
  z.strictObject({ kind: z.literal('streak_risk'), localDate: z.iso.date(), streakDays: count }),
  z.strictObject({
    kind: z.literal('weekly_summary'),
    /** Local date of the Sunday that closes the week. */
    weekEnding: z.iso.date(),
    xpGained: count,
    modulesRead: count,
    reviewsDone: count,
  }),
  z.strictObject({
    kind: z.literal('renewal_reminder'),
    /** 7 or 1 (E11-02 AC3). */
    daysLeft: z.union([z.literal(7), z.literal(1)]),
    periodEnd: z.iso.datetime(),
  }),
  z.strictObject({ kind: z.literal('badge_earned'), badgeSlug: z.string().min(1).max(64) }),
  z.strictObject({ kind: z.literal('level_up'), level: z.number().int().min(2) }),
]);

export type NotificationEvent = z.infer<typeof notificationEventSchema>;

export type NotifyResult =
  /** A row with the same `(user, kind, dedupe_key)` already exists: nothing was written or sent. */
  | { status: 'duplicate' }
  | { status: 'created'; notificationId: string; email: 'sent' | 'skipped' | 'failed' | 'none' };
