import { getTranslations } from 'next-intl/server';
import { NotificationList } from '@/components/notifications/notification-list';
import { PageHeader } from '@/components/ui-kit/page-header';
import { requireUser } from '@/lib/auth/session';
import { listNotifications } from '@/lib/notify/queries';

export default async function NotifikasiPage() {
  await requireUser('/notifikasi');
  const [t, page] = await Promise.all([
    getTranslations('notifications.ui'),
    listNotifications({}),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('pageDescription')} />
      <NotificationList initialItems={page.items} initialNextCursor={page.nextCursor} />
    </div>
  );
}
