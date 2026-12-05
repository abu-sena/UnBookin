'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { BellIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui-kit/empty-state';
import { markRead } from '@/lib/notify/actions';
import { loadMoreNotifications } from './actions';
import { NotificationItem } from './notification-item';
import type { NotificationItemView } from './types';

type NotificationListProps = {
  initialItems: NotificationItemView[];
  initialNextCursor: string | null;
};

/** Full notifications list with "Muat lagi" pagination and an empty state. */
export function NotificationList({ initialItems, initialNextCursor }: NotificationListProps) {
  const t = useTranslations('notifications.ui');
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialNextCursor);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function openItem(item: NotificationItemView) {
    if (item.readAt === null) {
      const now = new Date().toISOString();
      setItems((current) =>
        current.map((row) => (row.id === item.id ? { ...row, readAt: now } : row)),
      );
      await markRead({ id: item.id });
    }
    if (item.href) router.push(item.href);
  }

  async function loadMore() {
    if (!cursor || busy) return;
    setBusy(true);
    setFailed(false);
    const result = await loadMoreNotifications({ cursor });
    if (result.ok) {
      setItems((current) => [...current, ...result.items]);
      setCursor(result.nextCursor);
    } else {
      setFailed(true);
    }
    setBusy(false);
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={BellIcon}
        message={t('empty')}
        actionLabel={t('emptyAction')}
        actionHref="/library"
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="border-border bg-surface divide-border flex flex-col divide-y rounded-[var(--radius-card)] border">
        {items.map((item) => (
          <NotificationItem key={item.id} item={item} onSelect={(row) => void openItem(row)} />
        ))}
      </ul>

      {failed ? (
        <p role="alert" className="text-danger text-small">
          {t('loadError')}
        </p>
      ) : null}

      {cursor ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          disabled={busy}
          onClick={() => void loadMore()}
        >
          {busy ? t('loadingMore') : t('loadMore')}
        </Button>
      ) : null}
    </div>
  );
}
