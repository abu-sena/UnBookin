import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/ui-kit/page-header';
import { formatIdr } from '@/lib/format';
import { fetchAdminDashboard } from '@/lib/admin/actions';
import { adminErrorKey } from '@/components/admin/errors';
import { formatUsd } from '@/components/admin/format';

const integer = new Intl.NumberFormat('id-ID');

export default async function AdminDashboardPage() {
  const [t, tErrors, result] = await Promise.all([
    getTranslations('admin'),
    getTranslations('adminErrors'),
    fetchAdminDashboard(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('dashboard.title')} description={t('dashboard.description')} />
      {result.ok ? (
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label={t('dashboard.newUsersToday')} value={integer.format(result.data.newUsersToday)} />
          <Stat label={t('dashboard.newUsers7d')} value={integer.format(result.data.newUsers7d)} />
          <Stat label={t('dashboard.dau')} value={integer.format(result.data.dau)} />
          <Stat label={t('dashboard.wau')} value={integer.format(result.data.wau)} />
          <Stat label={t('dashboard.unbooksToday')} value={integer.format(result.data.unbooksToday)} />
          <Stat
            label={t('dashboard.unbooksThisMonth')}
            value={integer.format(result.data.unbooksThisMonth)}
          />
          <Stat
            label={t('dashboard.activePaidSubscribers')}
            value={integer.format(result.data.activePaidSubscribers)}
          />
          <Stat
            label={t('dashboard.revenueThisMonth')}
            value={formatIdr(result.data.revenueThisMonthIdr)}
          />
          <Stat label={t('dashboard.aiCostToday')} value={formatUsd(result.data.aiCostTodayUsd)} />
          <Stat
            label={t('dashboard.aiCostThisMonth')}
            value={formatUsd(result.data.aiCostThisMonthUsd)}
          />
          <Stat
            label={t('dashboard.avgAiCostPerUnbook')}
            value={formatUsd(result.data.avgAiCostPerReadyUnbookUsd)}
          />
        </dl>
      ) : (
        <p role="alert" className="text-small text-danger">
          {t('dashboard.error')} {tErrors(adminErrorKey(result.error))}
        </p>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-[var(--radius-card)] border p-4">
      <dt className="text-small text-text-muted">{label}</dt>
      <dd className="text-h2 tabular-nums">{value}</dd>
    </div>
  );
}
