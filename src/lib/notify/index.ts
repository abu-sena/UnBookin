import 'server-only';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { notifications, unbooks, users } from '@/db/schema';
import { notificationVars } from './copy';
import {
  buildNotificationEmail,
  isEmailConfigured,
  sendNotificationEmail,
  unsubscribeLink,
  type EmailStatus,
} from './email';
import { dataFor, dedupeKeyFor, hrefFor, isEmailEvent } from './keys';
import { emailKindEnabled, loadEmailPrefs } from './prefs';
import type { NotificationEvent, NotifyResult } from './types';
import { notificationEventSchema } from './types';

export * from './types';

async function recordEmailStatus(notificationId: string, status: EmailStatus): Promise<EmailStatus> {
  try {
    await db
      .update(notifications)
      .set({ emailStatus: status })
      .where(eq(notifications.id, notificationId));
  } catch {
    // The notification row is already committed; a status write failure is not fatal.
  }
  return status;
}

/**
 * Delivers one email for an already-inserted notification. Every failure mode
 * (missing config, pref off, disabled user, vendor error) returns a status and
 * never throws, so the caller can keep its own transaction result.
 */
async function deliverEmail(
  userId: string,
  event: NotificationEvent,
  notificationId: string,
): Promise<EmailStatus> {
  if (!isEmailEvent(event)) return 'skipped';
  try {
    const [user] = await db
      .select({ email: users.email, disabledAt: users.disabledAt, deletedAt: users.deletedAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!user?.email || user.disabledAt || user.deletedAt) {
      return recordEmailStatus(notificationId, 'skipped');
    }

    const prefs = await loadEmailPrefs(userId);
    if (!emailKindEnabled(prefs, event.kind)) {
      return recordEmailStatus(notificationId, 'skipped');
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!isEmailConfigured(appUrl)) return recordEmailStatus(notificationId, 'skipped');

    let title: string | undefined;
    if (event.kind === 'unbook_ready') {
      const [book] = await db
        .select({ title: unbooks.title })
        .from(unbooks)
        .where(and(eq(unbooks.id, event.unbookId), eq(unbooks.userId, userId)))
        .limit(1);
      title = book?.title;
    }

    const email = buildNotificationEmail({
      event,
      userId,
      href: hrefFor(event),
      vars: notificationVars(event, title === undefined ? {} : { title }),
      appUrl: appUrl!,
      secret: process.env.NOTIFY_UNSUBSCRIBE_SECRET,
    });
    if (!email) return recordEmailStatus(notificationId, 'skipped');

    const status = await sendNotificationEmail({
      to: user.email,
      email,
      unsubscribe: unsubscribeLink(event, userId, appUrl!, process.env.NOTIFY_UNSUBSCRIBE_SECRET),
    });
    return recordEmailStatus(notificationId, status);
  } catch {
    return recordEmailStatus(notificationId, 'failed');
  }
}

/**
 * E14 single entry point (M9 contract; `m9-notify-core` implements the body).
 *
 * - Validates `event` with `notificationEventSchema`.
 * - Derives the dedupe key from the event and inserts the `notifications` row
 *   with ON CONFLICT DO NOTHING; a conflict returns `{ status: 'duplicate' }`.
 * - For `EMAIL_KINDS`, sends one email through Resend when the user's
 *   `notification_prefs` allow it, the user is not disabled or deleted, and
 *   email is configured; otherwise `email: 'skipped'`.
 * - Never throws for email failures (records `failed`); never logs addresses or
 *   email bodies.
 */
export async function notify(userId: string, event: NotificationEvent): Promise<NotifyResult> {
  const parsed = notificationEventSchema.safeParse(event);
  if (!parsed.success) throw new Error('invalidNotificationEvent');
  const valid = parsed.data;
  const dedupeKey = dedupeKeyFor(valid);

  const [row] = await db
    .insert(notifications)
    .values({
      userId,
      kind: valid.kind,
      dedupeKey,
      data: dataFor(valid),
      href: hrefFor(valid),
    })
    .onConflictDoNothing({
      target: [notifications.userId, notifications.kind, notifications.dedupeKey],
    })
    .returning({ id: notifications.id });

  if (!row) return { status: 'duplicate' };
  if (!isEmailEvent(valid)) {
    return { status: 'created', notificationId: row.id, email: 'none' };
  }

  const email = await deliverEmail(userId, valid, row.id);
  return { status: 'created', notificationId: row.id, email };
}

type InAppEvent = Extract<NotificationEvent, { kind: 'badge_earned' | 'level_up' }>;
type InsertExecutor = Pick<typeof db, 'insert'>;

/**
 * In-app-only kinds (no email) written with the CALLER's transaction, so a game reconciliation never waits on a
 * second pool connection and a rolled-back reconciliation leaves no notification behind. Dedupe as in `notify`.
 */
export async function recordInAppNotification(
  executor: InsertExecutor,
  userId: string,
  event: InAppEvent,
): Promise<void> {
  const valid = notificationEventSchema.parse(event);
  if (isEmailEvent(valid)) throw new Error('invalidNotificationEvent');
  await executor
    .insert(notifications)
    .values({
      userId,
      kind: valid.kind,
      dedupeKey: dedupeKeyFor(valid),
      data: dataFor(valid),
      href: hrefFor(valid),
    })
    .onConflictDoNothing({
      target: [notifications.userId, notifications.kind, notifications.dedupeKey],
    });
}
