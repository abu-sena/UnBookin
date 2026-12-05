import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ChevronLeftIcon } from 'lucide-react';
import { NotificationSettings } from '@/components/notifications/notification-settings';
import { PageHeader } from '@/components/ui-kit/page-header';
import { requireUser } from '@/lib/auth/session';
import { getNotificationPrefs } from '@/lib/notify/queries';

export default async function NotificationSettingsPage() {
  await requireUser('/settings/notifikasi');
  const [t, tSettings, prefs] = await Promise.all([
    getTranslations('notifications.settings'),
    getTranslations('settings'),
    getNotificationPrefs(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/settings"
        className="text-small text-text-muted hover:text-text inline-flex min-h-11 w-fit items-center gap-1"
      >
        <ChevronLeftIcon className="size-4" aria-hidden="true" />
        {tSettings('back')}
      </Link>
      <PageHeader title={t('title')} description={t('description')} />
      <NotificationSettings initialPrefs={prefs} />
    </div>
  );
}
