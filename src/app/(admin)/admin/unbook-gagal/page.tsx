import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/ui-kit/page-header';
import { Button } from '@/components/ui/button';
import { adminErrorKey } from '@/components/admin/errors';
import { formatDateTime } from '@/components/admin/format';
import { fetchFailedUnbooks } from '@/lib/admin/actions';

type FailedPageProps = {
  searchParams: Promise<{ cursor?: string | string[] }>;
};

export default async function AdminFailedUnbooksPage({ searchParams }: FailedPageProps) {
  const [t, tErrors, params] = await Promise.all([
    getTranslations('admin'),
    getTranslations('adminErrors'),
    searchParams,
  ]);
  const cursor = typeof params.cursor === 'string' ? params.cursor : (params.cursor?.[0] ?? '');
  const result = await fetchFailedUnbooks(cursor ? { cursor } : {});

  const nextHref =
    result.ok && result.data.nextCursor
      ? `/admin/unbook-gagal?cursor=${encodeURIComponent(result.data.nextCursor)}`
      : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('failed.title')} description={t('failed.description')} />
      {result.ok ? (
        result.data.items.length === 0 ? (
          <p className="text-small text-text-muted">{t('failed.empty')}</p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left">
                <thead>
                  <tr className="border-border text-caption text-text-muted border-b">
                    <th className="py-2 pr-4 font-medium">{t('failed.titleLabel')}</th>
                    <th className="py-2 pr-4 font-medium">{t('failed.stage')}</th>
                    <th className="py-2 pr-4 font-medium">{t('failed.errorCode')}</th>
                    <th className="py-2 pr-4 font-medium">{t('failed.owner')}</th>
                    <th className="py-2 pr-4 font-medium">{t('failed.createdAt')}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.items.map((row) => (
                    <tr key={row.id} className="border-border border-b align-middle">
                      <td className="py-2 pr-4">{row.title}</td>
                      <td className="py-2 pr-4">{row.stage ?? t('failed.errorFallback')}</td>
                      <td className="py-2 pr-4">{row.errorCode ?? t('failed.errorFallback')}</td>
                      <td className="py-2 pr-4 break-all">{row.ownerEmail ?? '—'}</td>
                      <td className="py-2 pr-4">{formatDateTime(row.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {nextHref ? (
              <Button asChild variant="outline" className="min-h-11 w-fit">
                <Link href={nextHref}>{t('failed.next')}</Link>
              </Button>
            ) : null}
          </div>
        )
      ) : (
        <p role="alert" className="text-small text-danger">
          {t('failed.error')} {tErrors(adminErrorKey(result.error))}
        </p>
      )}
    </div>
  );
}
