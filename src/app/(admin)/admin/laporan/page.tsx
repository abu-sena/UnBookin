import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/ui-kit/page-header';
import { TakedownQueue } from '@/components/admin/takedown-queue';
import { adminErrorKey } from '@/components/admin/errors';
import { fetchTakedownRequests } from '@/lib/admin/actions';

export default async function AdminTakedownsPage() {
  const [t, tErrors, requests] = await Promise.all([
    getTranslations('admin'),
    getTranslations('adminErrors'),
    fetchTakedownRequests({}),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('takedowns.title')} description={t('takedowns.description')} />
      {requests.ok ? (
        <TakedownQueue
          items={requests.data.map((row) => ({
            id: row.id,
            reporterName: row.reporterName,
            reporterEmail: row.reporterEmail,
            workTitle: row.workTitle,
            description: row.description,
            targetRef: row.targetRef,
            status: row.status,
            createdAtIso: row.createdAt.toISOString(),
          }))}
        />
      ) : (
        <p role="alert" className="text-small text-danger">
          {t('takedowns.error')} {tErrors(adminErrorKey(requests.error))}
        </p>
      )}
    </div>
  );
}
