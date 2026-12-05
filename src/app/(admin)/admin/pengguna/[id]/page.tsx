import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronLeftIcon } from 'lucide-react';
import { PageHeader } from '@/components/ui-kit/page-header';
import { UserActions } from '@/components/admin/user-actions';
import { adminErrorKey } from '@/components/admin/errors';
import { formatDate, formatDateTime } from '@/components/admin/format';
import { getAdminUserDetail } from '@/lib/admin/actions';
import { requireAdmin } from '@/lib/auth/session';

type UserDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminUserDetailPage({ params }: UserDetailPageProps) {
  const { id } = await params;
  const [t, tErrors, actor, result] = await Promise.all([
    getTranslations('admin'),
    getTranslations('adminErrors'),
    requireAdmin('/admin/pengguna'),
    getAdminUserDetail(id),
  ]);

  if (!result.ok) {
    if (result.error === 'notFound') notFound();
    return (
      <p role="alert" className="text-small text-danger">
        {t('users.detail.error')} {tErrors(adminErrorKey(result.error))}
      </p>
    );
  }

  const user = result.data;
  const canDisable = user.role !== 'admin' && user.id !== actor.id;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/pengguna"
        className="text-small text-text-muted hover:text-text inline-flex min-h-11 w-fit items-center gap-1"
      >
        <ChevronLeftIcon className="size-4" aria-hidden="true" />
        {t('users.detail.back')}
      </Link>
      <PageHeader title={user.name ?? user.email ?? t('users.detail.title')} description={user.email ?? undefined} />

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={t('users.columns.role')} value={t(`users.role.${user.role}`)} />
        <Field
          label={t('users.columns.status')}
          value={user.disabledAt ? t('users.status.disabled') : t('users.status.active')}
        />
        <Field label={t('users.columns.created')} value={formatDate(user.createdAt)} />
        <Field label={t('users.detail.planLabel')} value={user.planCode} />
        <Field
          label={t('users.detail.periodEnd')}
          value={user.currentPeriodEnd ? formatDate(user.currentPeriodEnd) : t('users.detail.noPeriod')}
        />
        <Field label={t('users.columns.unbookCount')} value={String(user.unbookCount)} />
        <Field
          label={t('users.columns.lastActivity')}
          value={user.lastActivityAt ? formatDateTime(user.lastActivityAt) : t('users.never')}
        />
      </dl>

      <section className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4">
        <h2 className="text-h3">{t('users.detail.usageTitle')}</h2>
        {user.usage ? (
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t('users.columns.period')} value={user.usage.period} />
            <Field label={t('users.columns.unbooksUsed')} value={String(user.usage.unbooksUsed)} />
            <Field
              label={t('users.columns.mentorMessagesUsed')}
              value={String(user.usage.mentorMessagesUsed)}
            />
            <Field
              label={t('users.columns.pagesProcessed')}
              value={String(user.usage.pagesProcessed)}
            />
          </dl>
        ) : (
          <p className="text-small text-text-muted">{t('common.empty')}</p>
        )}
      </section>

      <UserActions userId={user.id} disabled={user.disabledAt !== null} canDisable={canDisable} />
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-caption text-text-muted">{label}</dt>
      <dd className="text-small break-words">{value}</dd>
    </div>
  );
}
