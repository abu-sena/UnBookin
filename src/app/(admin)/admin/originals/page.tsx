import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/ui-kit/page-header';
import { OriginalCreateForm } from '@/components/admin/original-create-form';
import { adminErrorKey } from '@/components/admin/errors';
import { fetchAdminOriginals, fetchInterests } from '@/lib/admin/actions';
import { formatIdr } from '@/lib/format';

export default async function AdminOriginalsPage() {
  const [t, tErrors, originals, interests] = await Promise.all([
    getTranslations('admin'),
    getTranslations('adminErrors'),
    fetchAdminOriginals(),
    fetchInterests(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('originals.title')} description={t('originals.description')} />

      {interests.ok ? (
        <OriginalCreateForm interests={interests.data.map((row) => ({ id: row.id, name: row.name }))} />
      ) : null}

      {originals.ok ? (
        originals.data.length === 0 ? (
          <p className="text-small text-text-muted">{t('originals.empty')}</p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-border text-caption text-text-muted border-b">
                  <th className="py-2 pr-4 font-medium">{t('originals.columns.title')}</th>
                  <th className="py-2 pr-4 font-medium">{t('originals.columns.slug')}</th>
                  <th className="py-2 pr-4 font-medium">{t('originals.columns.author')}</th>
                  <th className="py-2 pr-4 font-medium">{t('originals.columns.interest')}</th>
                  <th className="py-2 pr-4 font-medium">{t('originals.columns.price')}</th>
                  <th className="py-2 pr-4 font-medium">{t('originals.columns.published')}</th>
                  <th className="py-2 pr-4 font-medium">{t('originals.columns.unbookStatus')}</th>
                  <th className="py-2 pr-4 font-medium">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {originals.data.map((original) => (
                  <tr key={original.id} className="border-border border-b align-middle">
                    <td className="py-2 pr-4">{original.title}</td>
                    <td className="py-2 pr-4">{original.slug}</td>
                    <td className="py-2 pr-4">{original.authorName}</td>
                    <td className="py-2 pr-4">{original.interestName ?? '—'}</td>
                    <td className="py-2 pr-4 tabular-nums">{formatIdr(original.priceIdr)}</td>
                    <td className="py-2 pr-4">
                      {original.isPublished
                        ? t('originals.published')
                        : t('originals.unpublished')}
                    </td>
                    <td className="py-2 pr-4">
                      {original.unbookStatus
                        ? t(`originals.status.${original.unbookStatus}`)
                        : t('originals.status.none')}
                    </td>
                    <td className="py-2 pr-4">
                      <Link
                        href={`/admin/originals/${original.id}`}
                        className="text-primary inline-flex min-h-11 items-center hover:underline"
                      >
                        {t('common.edit')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <p role="alert" className="text-small text-danger">
          {t('originals.error')} {tErrors(adminErrorKey(originals.error))}
        </p>
      )}
    </div>
  );
}
