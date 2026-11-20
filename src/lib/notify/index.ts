import 'server-only';
import type { NotificationEvent, NotifyResult } from './types';

export * from './types';

/**
 * E14 single entry point (M9 contract; `m9-notify-core` implements the body).
 *
 * - Validates `event` with `notificationEventSchema`.
 * - Derives the dedupe key from the event (e.g. `review_due:<localDate>`, `unbook_ready:<unbookId>`) and inserts the
 *   `notifications` row with ON CONFLICT DO NOTHING; a conflict returns `{ status: 'duplicate' }`.
 * - For `EMAIL_KINDS`, sends one email through Resend when the user's `notification_prefs` allow it, the user is not
 *   disabled or deleted, and email is configured (`RESEND_API_KEY` + `EMAIL_FROM`); otherwise `email: 'skipped'`.
 *   The outcome is stored in `notifications.email_status`.
 * - Never throws for email failures (records `failed`); never logs addresses or email bodies.
 */
export async function notify(userId: string, event: NotificationEvent): Promise<NotifyResult> {
  void userId;
  void event;
  throw new Error('notify is implemented by the m9-notify-core task');
}
