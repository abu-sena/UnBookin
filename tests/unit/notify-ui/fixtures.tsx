import type { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '@/messages/id.json';
import type { NotificationItemView } from '@/components/notifications/types';
import type { EmailPrefs } from '@/lib/notify/prefs';
import type { ByokModelOptions } from '@/lib/byok/model-prefs';

export function wrap(node: ReactNode) {
  return (
    <NextIntlClientProvider locale="id" messages={messages}>
      {node}
    </NextIntlClientProvider>
  );
}

export const UNREAD_REVIEW: NotificationItemView = {
  id: '11111111-1111-4111-8111-111111111111',
  kind: 'review_due',
  data: { dueCount: 5 },
  href: '/review',
  readAt: null,
  createdAt: '2026-12-05T08:00:00.000Z',
};

export const EARLIER_LEVEL: NotificationItemView = {
  id: '22222222-2222-4222-8222-222222222222',
  kind: 'level_up',
  data: { level: 3 },
  href: '/progress',
  readAt: '2026-12-04T08:00:00.000Z',
  createdAt: '2026-12-04T08:00:00.000Z',
};

export const ALL_PREFS_ON: EmailPrefs = {
  emailReviewDue: true,
  emailStreakRisk: true,
  emailWeeklySummary: true,
  emailUnbookReady: true,
  emailRenewal: true,
};

export const MODEL_OPTIONS: ByokModelOptions = {
  categories: [
    {
      category: 'module_writing',
      selectedId: 'model-write-1',
      models: [
        {
          id: 'model-write-1',
          category: 'module_writing',
          model: 'vendor/one',
          label: 'Model Satu',
          sortOrder: 1,
        },
        {
          id: 'model-write-2',
          category: 'module_writing',
          model: 'vendor/two',
          label: 'Model Dua',
          sortOrder: 2,
        },
      ],
    },
    {
      category: 'mentor',
      selectedId: null,
      models: [
        {
          id: 'model-mentor-1',
          category: 'mentor',
          model: 'vendor/mentor',
          label: 'Model Mentor',
          sortOrder: 1,
        },
      ],
    },
  ],
};

export const EMPTY_MODEL_OPTIONS: ByokModelOptions = {
  categories: [
    { category: 'module_writing', selectedId: null, models: [] },
    { category: 'mentor', selectedId: null, models: [] },
  ],
};
