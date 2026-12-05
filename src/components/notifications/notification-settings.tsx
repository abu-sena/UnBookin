'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { updateNotificationPrefs } from '@/lib/notify/actions';
import type { EmailPrefs } from '@/lib/notify/prefs';
import { NotificationSwitch } from './notification-switch';

type PrefField = keyof EmailPrefs;

type NotificationSettingsProps = {
  initialPrefs: EmailPrefs;
  /** `/dev/ui` only: toggles are local and never call the server action. */
  demo?: boolean;
};

const FIELDS = [
  { field: 'emailUnbookReady', labelKey: 'kinds.unbookReady' },
  { field: 'emailReviewDue', labelKey: 'kinds.reviewDue' },
  { field: 'emailStreakRisk', labelKey: 'kinds.streakRisk' },
  { field: 'emailWeeklySummary', labelKey: 'kinds.weeklySummary' },
  { field: 'emailRenewal', labelKey: 'kinds.renewal' },
] as const satisfies ReadonlyArray<{ field: PrefField; labelKey: string }>;

/** E14-04: five email toggles with optimistic UI and rollback on failure. */
export function NotificationSettings({ initialPrefs, demo = false }: NotificationSettingsProps) {
  const t = useTranslations('notifications.settings');
  const [prefs, setPrefs] = useState(initialPrefs);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle(field: PrefField, next: boolean) {
    const previous = prefs;
    setPrefs((current) => ({ ...current, [field]: next }));
    setFailed(false);
    if (demo) return;

    setBusy(true);
    const result = await updateNotificationPrefs({ [field]: next });
    if (!result.ok) {
      setPrefs(previous);
      setFailed(true);
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="border-border bg-surface flex flex-col rounded-[var(--radius-card)] border">
        <h2 className="text-h3 border-border border-b px-4 py-3">{t('emailTitle')}</h2>
        <ul className="divide-border divide-y">
          {FIELDS.map(({ field, labelKey }) => (
            <li
              key={field}
              className="flex min-h-14 items-center justify-between gap-3 px-4 py-2"
            >
              <span className="text-small font-medium">{t(labelKey)}</span>
              <NotificationSwitch
                checked={prefs[field]}
                label={t(labelKey)}
                disabled={busy}
                onCheckedChange={(next) => void toggle(field, next)}
              />
            </li>
          ))}
        </ul>
      </section>

      {failed ? (
        <p role="alert" className="text-danger text-small">
          {t('saveError')}
        </p>
      ) : null}

      <p className="text-small text-text-muted">{t('alwaysNote')}</p>
    </div>
  );
}
