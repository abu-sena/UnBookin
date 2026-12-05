'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { BellIcon } from 'lucide-react';
import { useState } from 'react';
import { Sheet } from '@/components/layout/sheet';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui-kit/empty-state';
import { markAllRead, markRead } from '@/lib/notify/actions';
import { NotificationItem } from './notification-item';
import type { NotificationItemView } from './types';

type NotificationBellProps = {
  /** Server-rendered unread count; never polled. */
  unreadCount: number;
  /** Latest notifications, newest first (at most 10). */
  items: NotificationItemView[];
};

/** E14-02: bell with an unread badge that opens the latest notifications in a bottom sheet. */
export function NotificationBell({ unreadCount, items }: NotificationBellProps) {
  const t = useTranslations('notifications.ui');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(unreadCount);
  const [list, setList] = useState(items);
  const [busy, setBusy] = useState(false);

  const badge = count > 9 ? '9+' : String(count);
  const label = count > 0 ? t('bellAriaCount', { count }) : t('bellAria');

  async function openItem(item: NotificationItemView) {
    setOpen(false);
    const wasUnread = item.readAt === null;
    if (wasUnread) {
      const now = new Date().toISOString();
      setList((current) =>
        current.map((row) => (row.id === item.id ? { ...row, readAt: now } : row)),
      );
      setCount((current) => Math.max(0, current - 1));
      await markRead({ id: item.id });
    }
    if (item.href) router.push(item.href);
  }

  async function markAllLocally() {
    if (busy) return;
    setBusy(true);
    const result = await markAllRead();
    if (result.ok) {
      const now = new Date().toISOString();
      setList((current) => current.map((row) => ({ ...row, readAt: row.readAt ?? now })));
      setCount(0);
    }
    setBusy(false);
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        data-testid="notification-bell"
        onClick={() => setOpen(true)}
        className="relative"
      >
        <BellIcon aria-hidden="true" />
        {count > 0 ? (
          <span
            data-testid="notification-badge"
            aria-hidden="true"
            className="bg-danger text-caption absolute top-1 right-1 inline-flex min-w-4 items-center justify-center rounded-[var(--radius-full)] px-1 text-white"
          >
            {badge}
          </span>
        ) : null}
      </Button>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={t('title')}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              disabled={busy || count === 0}
              onClick={() => void markAllLocally()}
            >
              {t('markAllRead')}
            </Button>
            <Button asChild variant="ghost" className="min-h-11 w-full">
              <Link href="/notifikasi" onClick={() => setOpen(false)}>
                {t('seeAll')}
              </Link>
            </Button>
          </>
        }
      >
        {list.length === 0 ? (
          <EmptyState
            icon={BellIcon}
            message={t('empty')}
            actionLabel={t('emptyAction')}
            actionHref="/library"
          />
        ) : (
          <ul className="divide-border divide-y">
            {list.map((item) => (
              <NotificationItem key={item.id} item={item} onSelect={(row) => void openItem(row)} />
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}
