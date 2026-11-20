import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from '@/db';
import { notificationPrefs, type NewNotificationPrefs } from '@/db/schema';
import { EMAIL_KINDS, type EmailKind } from './types';

export type UnsubscribeKind = EmailKind | 'all';

export type UnsubscribePayload = { userId: string; kind: UnsubscribeKind };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PREF_COLUMN = {
  unbook_ready: 'emailUnbookReady',
  review_due: 'emailReviewDue',
  streak_risk: 'emailStreakRisk',
  weekly_summary: 'emailWeeklySummary',
  renewal_reminder: 'emailRenewal',
} as const satisfies Record<EmailKind, keyof NewNotificationPrefs>;

const ALL_EMAIL_COLUMNS = Object.values(PREF_COLUMN);

export function isUnsubscribeKind(value: string): value is UnsubscribeKind {
  return value === 'all' || (EMAIL_KINDS as readonly string[]).includes(value);
}

function secretKey(secret?: string): string | null {
  const value = (secret ?? process.env.NOTIFY_UNSUBSCRIBE_SECRET)?.trim();
  return value ? value : null;
}

function sign(payload: string, key: string): Buffer {
  return createHmac('sha256', key).update(payload, 'utf8').digest();
}

/**
 * Token = base64url(`userId:kind`) + "." + base64url(HMAC-SHA256(payload)).
 * No expiry and no session: the token itself authorizes exactly one pref change.
 */
export function createUnsubscribeToken(
  userId: string,
  kind: UnsubscribeKind,
  secret?: string,
): string | null {
  const key = secretKey(secret);
  if (!key || !UUID_PATTERN.test(userId) || !isUnsubscribeKind(kind)) return null;
  const payload = Buffer.from(`${userId}:${kind}`, 'utf8').toString('base64url');
  return `${payload}.${sign(payload, key).toString('base64url')}`;
}

export function verifyUnsubscribeToken(
  token: string | null | undefined,
  secret?: string,
): UnsubscribePayload | null {
  const key = secretKey(secret);
  if (!key || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, signature] = parts as [string, string];

  let expected: Buffer;
  let received: Buffer;
  try {
    expected = sign(payload, key);
    received = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  let decoded: string;
  try {
    decoded = Buffer.from(payload, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const separator = decoded.lastIndexOf(':');
  if (separator <= 0) return null;
  const userId = decoded.slice(0, separator);
  const kind = decoded.slice(separator + 1);
  if (!UUID_PATTERN.test(userId) || !isUnsubscribeKind(kind)) return null;
  return { userId, kind };
}

/** Absolute one-click URL, or null when the app URL/secret is missing. */
export function unsubscribeUrl(
  appUrl: string | undefined,
  userId: string,
  kind: UnsubscribeKind,
  secret?: string,
): string | null {
  const base = appUrl?.replace(/\/$/, '');
  if (!base) return null;
  const token = createUnsubscribeToken(userId, kind, secret);
  if (!token) return null;
  return `${base}/api/notifications/unsubscribe?token=${encodeURIComponent(token)}`;
}

/** Turns one email kind off (or all of them), creating the prefs row when absent. */
export async function disableEmailKind(userId: string, kind: UnsubscribeKind): Promise<void> {
  const columns =
    kind === 'all' ? ALL_EMAIL_COLUMNS : [PREF_COLUMN[kind as EmailKind]];
  const values: NewNotificationPrefs = { userId };
  const set: Partial<NewNotificationPrefs> = {};
  for (const column of columns) {
    (values as Record<string, unknown>)[column] = false;
    (set as Record<string, unknown>)[column] = false;
  }
  await db
    .insert(notificationPrefs)
    .values(values)
    .onConflictDoUpdate({ target: notificationPrefs.userId, set });
}
