import Link from 'next/link';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { Skeleton } from '@/components/ui/skeleton';

type UnsubscribeSearchParams = Promise<{ status?: string }>;

/** The result depends on the query string (request data), so it streams inside Suspense (Cache Components). */
async function UnsubscribeResult({ searchParams }: { searchParams: UnsubscribeSearchParams }) {
  const [t, params] = await Promise.all([
    getTranslations('notifications.unsubscribePage'),
    searchParams,
  ]);
  const ok = params.status === 'ok';
  return (
    <p
      role={ok ? 'status' : 'alert'}
      className={
        ok
          ? 'text-success bg-success/10 text-small mt-6 rounded-[var(--radius-input)] p-3 leading-relaxed text-pretty'
          : 'text-danger bg-danger/10 text-small mt-6 rounded-[var(--radius-input)] p-3 leading-relaxed text-pretty'
      }
    >
      {t(ok ? 'ok' : 'invalid')}
    </p>
  );
}

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: UnsubscribeSearchParams;
}) {
  const t = await getTranslations('notifications.unsubscribePage');

  return (
    <main className="bg-background flex min-h-dvh items-center justify-center px-4 py-10">
      <section className="border-border bg-surface w-full max-w-md rounded-[var(--radius-card)] border p-6 shadow-[var(--shadow-card)] sm:p-8">
        <h1 className="text-h2 tracking-tight text-balance">{t('title')}</h1>
        <p className="text-muted-foreground text-small mt-2 leading-relaxed text-pretty">
          {t('description')}
        </p>
        <Suspense fallback={<Skeleton className="mt-6 h-12 w-full" />}>
          <UnsubscribeResult searchParams={searchParams} />
        </Suspense>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/settings"
            className="bg-primary text-primary-fg focus-visible:ring-ring focus-visible:ring-offset-background inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
          >
            {t('manage')}
          </Link>
          <Link
            href="/"
            className="text-primary focus-visible:ring-ring focus-visible:ring-offset-background inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] px-4 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
          >
            {t('back')}
          </Link>
        </div>
      </section>
    </main>
  );
}
