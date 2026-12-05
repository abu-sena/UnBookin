'use client';

import { useTranslations } from 'next-intl';
import { ByokModelPicker } from '@/components/byok/byok-model-picker';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { NotificationItem } from '@/components/notifications/notification-item';
import { NotificationSettings } from '@/components/notifications/notification-settings';
import type { NotificationItemView } from '@/components/notifications/types';
import type { EmailPrefs } from '@/lib/notify/prefs';
import type { ByokModelOptions } from '@/lib/byok/model-prefs';

const sampleItems: NotificationItemView[] = [
  {
    id: 'showcase-unbook',
    kind: 'unbook_ready',
    data: { unbookId: 'showcase-unbook' },
    href: '/library',
    readAt: null,
    createdAt: '2026-12-05T07:00:00.000Z',
  },
  {
    id: 'showcase-review',
    kind: 'review_due',
    data: { dueCount: 5 },
    href: '/review',
    readAt: null,
    createdAt: '2026-12-05T03:00:00.000Z',
  },
  {
    id: 'showcase-streak',
    kind: 'streak_risk',
    data: { streakDays: 6 },
    href: '/home',
    readAt: '2026-12-04T19:00:00.000Z',
    createdAt: '2026-12-04T12:00:00.000Z',
  },
  {
    id: 'showcase-level',
    kind: 'level_up',
    data: { level: 3 },
    href: '/progress',
    readAt: '2026-12-03T09:00:00.000Z',
    createdAt: '2026-12-03T09:00:00.000Z',
  },
  {
    id: 'showcase-weekly',
    kind: 'weekly_summary',
    data: { xpGained: 120, modulesRead: 4, reviewsDone: 18 },
    href: '/progress',
    readAt: null,
    createdAt: '2026-12-01T12:00:00.000Z',
  },
  {
    id: 'showcase-badge',
    kind: 'badge_earned',
    data: { badgeSlug: 'first-unbook' },
    href: '/progress',
    readAt: '2026-11-29T12:00:00.000Z',
    createdAt: '2026-11-29T12:00:00.000Z',
  },
  {
    id: 'showcase-renewal',
    kind: 'renewal_reminder',
    data: { daysLeft: 7 },
    href: '/settings/langganan',
    readAt: null,
    createdAt: '2026-11-28T12:00:00.000Z',
  },
];

const samplePrefs: EmailPrefs = {
  emailUnbookReady: true,
  emailReviewDue: true,
  emailStreakRisk: false,
  emailWeeklySummary: true,
  emailRenewal: true,
};

const modelOptions: ByokModelOptions = {
  categories: [
    {
      category: 'module_writing',
      selectedId: 'showcase-model-1',
      models: [
        {
          id: 'showcase-model-1',
          category: 'module_writing',
          model: 'vendor/model-one',
          label: 'Model Cepat',
          sortOrder: 1,
        },
        {
          id: 'showcase-model-2',
          category: 'module_writing',
          model: 'vendor/model-two',
          label: 'Model Teliti',
          sortOrder: 2,
        },
      ],
    },
    {
      category: 'mentor',
      selectedId: null,
      models: [
        {
          id: 'showcase-model-3',
          category: 'mentor',
          model: 'vendor/model-three',
          label: 'Model Mentor',
          sortOrder: 1,
        },
      ],
    },
  ],
};

const emptyOptions: ByokModelOptions = {
  categories: [
    { category: 'module_writing', selectedId: null, models: [] },
    { category: 'mentor', selectedId: null, models: [] },
  ],
};

/** `/dev/ui` data only: no notification action or BYOK save ever runs here. */
export function NotifyShowcase() {
  const t = useTranslations('notifications.ui');

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-muted">{t('devUiDescription')}</p>

      <div className="flex flex-col gap-3">
        <h3 className="text-h3">{t('bellStates')}</h3>
        <div className="flex items-center gap-2">
          <NotificationBell unreadCount={0} items={[]} />
          <NotificationBell unreadCount={3} items={sampleItems.slice(0, 3)} />
          <NotificationBell unreadCount={12} items={sampleItems} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-h3">{t('itemStates')}</h3>
        <ul className="border-border bg-surface divide-border flex flex-col divide-y rounded-[var(--radius-card)] border">
          {sampleItems.slice(0, 4).map((item) => (
            <NotificationItem key={item.id} item={item} onSelect={() => undefined} />
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-h3">{t('settingsStates')}</h3>
        <NotificationSettings initialPrefs={samplePrefs} demo />
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-h3">{t('modelPickerStates')}</h3>
        <ByokModelPicker isByokPlan hasKey initialOptions={modelOptions} demo idPrefix="showcase-byok" />
        <ByokModelPicker
          isByokPlan
          hasKey
          initialOptions={emptyOptions}
          demo
          idPrefix="showcase-byok-empty"
        />
        <ByokModelPicker
          isByokPlan={false}
          hasKey={false}
          initialOptions={emptyOptions}
          demo
          idPrefix="showcase-byok-free"
        />
      </div>
    </div>
  );
}
