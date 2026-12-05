'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { formatRelativeTime, notificationValues } from './notification-copy';
import { NotificationKindIcon } from './notification-kind-icon';
import type { NotificationItemView } from './types';

type NotificationItemProps = {
  item: NotificationItemView;
  onSelect: (item: NotificationItemView) => void;
};

/** Dynamic `notifications.<kind>` keys; values are plain ids and numbers from `data`. */
type KindTranslator = (key: string, values?: Record<string, string | number>) => string;

/** One notification row: icon, copy title/body, relative time and unread styling. */
export function NotificationItem({ item, onSelect }: NotificationItemProps) {
  const t = useTranslations('notifications') as unknown as KindTranslator;
  const tUi = useTranslations('notifications.ui');
  const unread = item.readAt === null;
  const values = notificationValues(item.data);
  const fallbackBody =
    item.kind === 'unbook_ready' && typeof item.data.title !== 'string';

  const title = t(`${item.kind}.title`, values);
  const body = fallbackBody
    ? tUi('unbookReadyBodyFallback')
    : t(`${item.kind}.body`, values);

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(item)}
        className={cn(
          'duration-fast ease-out-soft flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left transition-colors',
          'hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none',
          unread && 'bg-primary-soft/50',
        )}
      >
        <span className="bg-surface-2 text-text-muted flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-full)]">
          <NotificationKindIcon kind={item.kind} className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-start gap-2">
            <span className={cn('text-small min-w-0 flex-1', unread ? 'font-semibold' : 'font-medium')}>
              {title}
            </span>
            {unread ? (
              <span
                className="bg-primary mt-1 size-2 shrink-0 rounded-[var(--radius-full)]"
                aria-label={tUi('unread')}
                role="img"
              />
            ) : null}
          </span>
          <span className="text-small text-text-muted line-clamp-2">{body}</span>
          <span className="text-caption text-text-muted" suppressHydrationWarning>
            {formatRelativeTime(item.createdAt)}
          </span>
        </span>
      </button>
    </li>
  );
}
