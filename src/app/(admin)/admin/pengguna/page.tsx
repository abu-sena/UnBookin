import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/ui-kit/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminErrorKey } from '@/components/admin/errors';
import { formatDate } from '@/components/admin/format';
import { searchAdminUsers } from '@/lib/admin/actions';

type UsersPageProps = {
  searchParams: Promise<{ q?: string | string[]; cursor?: string | string[] }>;
};

function first(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : (value?.[0] ?? '');
}

export default async function AdminUsersPage({ searchParams }: UsersPageProps) {
  const [t, tErrors, params] = await Promise.all([
    getTranslations('admin'),
    getTranslations('adminErrors'),
    searchParams,
  ]);
  const q = first(params.q).slice(0, 120);
  const cursor = first(params.cursor);
  const result = await searchAdminUsers({ q, ...(cursor ? { cursor } : {}) });

  const nextHref = result.ok && result.data.nextCursor
    ? `/admin/pengguna?q=${encodeURIComponent(q)}&cursor=${encodeURIComponent(result.data.nextCursor)}`
    : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('users.title')} description={t('users.description')} />

      <form action="/admin/pengguna" method="get" className="flex max-w-md flex-wrap items-end gap-2">
        <label htmlFor="admin-user-search" className="text-small flex-1 font-medium">
          {t('users.searchLabel')}
          <Input
            id="admin-user-search"
            name="q"
            defaultValue={q}
            placeholder={t('users.searchPlaceholder')}
            className="mt-1 min-h-11"
          />
        </label>
        <Button type="submit" className="min-h-11">
          {t('common.search')}
        </Button>
      </form>

      {result.ok ? (
        result.data.items.length === 0 ? (
          <p className="text-small text-text-muted">
            {q ? t('users.noMatches') : t('users.empty')}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-border text-caption text-text-muted border-b">
                    <th className="py-2 pr-4 font-medium">{t('users.columns.name')}</th>
                    <th className="py-2 pr-4 font-medium">{t('users.columns.email')}</th>
                    <th className="py-2 pr-4 font-medium">{t('users.columns.role')}</th>
                    <th className="py-2 pr-4 font-medium">{t('users.columns.status')}</th>
                    <th className="py-2 pr-4 font-medium">{t('users.columns.created')}</th>
                    <th className="py-2 pr-4 font-medium">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.items.map((user) => (
                    <tr key={user.id} className="border-border border-b align-middle">
                      <td className="py-2 pr-4">{user.name ?? '—'}</td>
                      <td className="py-2 pr-4">{user.email ?? '—'}</td>
                      <td className="py-2 pr-4">{t(`users.role.${user.role}`)}</td>
                      <td className="py-2 pr-4">
                        {user.disabledAt ? t('users.status.disabled') : t('users.status.active')}
                      </td>
                      <td className="py-2 pr-4">{formatDate(user.createdAt)}</td>
                      <td className="py-2 pr-4">
                        <Link
                          href={`/admin/pengguna/${user.id}`}
                          className="text-primary inline-flex min-h-11 items-center hover:underline"
                        >
                          {t('users.view')}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {nextHref ? (
              <Button asChild variant="outline" className="min-h-11 w-fit">
                <Link href={nextHref}>{t('users.next')}</Link>
              </Button>
            ) : null}
          </div>
        )
      ) : (
        <p role="alert" className="text-small text-danger">
          {t('users.error')} {tErrors(adminErrorKey(result.error))}
        </p>
      )}
    </div>
  );
}
