'use server';

import {
  listNotifications,
  type NotificationView,
} from '@/lib/notify/queries';

export type LoadMoreResult =
  | { ok: true; items: NotificationView[]; nextCursor: string | null }
  | { ok: false };

/** Pagination for the notifications page; `cursor` is the last seen `createdAt`. */
export async function loadMoreNotifications(input: unknown): Promise<LoadMoreResult> {
  try {
    const page = await listNotifications(input);
    return { ok: true, items: page.items, nextCursor: page.nextCursor };
  } catch {
    return { ok: false };
  }
}
