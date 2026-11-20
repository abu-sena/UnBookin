import 'server-only';
import { and, count, desc, eq, isNull, lt } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { notifications } from '@/db/schema';
import { requireUser } from '@/lib/auth/session';
import { loadEmailPrefs, type EmailPrefs } from './prefs';

export type NotificationView = {
  id: string;
  kind: string;
  data: Record<string, string | number | boolean | null>;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPage = {
  items: NotificationView[];
  nextCursor: string | null;
};

const PAGE_SIZE = 20;

const listSchema = z.strictObject({ cursor: z.iso.datetime().optional() });

export async function getUnreadCount(): Promise<number> {
  const user = await requireUser('/home');
  const [row] = await db
    .select({ value: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  return Number(row?.value ?? 0);
}

/** Newest first, 20 per page; `cursor` is the last seen `createdAt` ISO string. */
export async function listNotifications(input: unknown = {}): Promise<NotificationPage> {
  const user = await requireUser('/home');
  const parsed = listSchema.safeParse(input);
  if (!parsed.success) return { items: [], nextCursor: null };

  const conditions = [eq(notifications.userId, user.id)];
  if (parsed.data.cursor) conditions.push(lt(notifications.createdAt, new Date(parsed.data.cursor)));

  const rows = await db
    .select({
      id: notifications.id,
      kind: notifications.kind,
      data: notifications.data,
      href: notifications.href,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(and(...conditions))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(PAGE_SIZE + 1);

  const page = rows.slice(0, PAGE_SIZE).map((row) => ({
    id: row.id,
    kind: row.kind,
    data: row.data,
    href: row.href,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
  const nextCursor =
    rows.length > PAGE_SIZE ? (page[page.length - 1]?.createdAt ?? null) : null;
  return { items: page, nextCursor };
}

export async function getNotificationPrefs(): Promise<EmailPrefs> {
  const user = await requireUser('/settings');
  return loadEmailPrefs(user.id);
}
