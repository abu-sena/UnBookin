import { getTranslations } from 'next-intl/server';

export default async function AdminLoading() {
  const t = await getTranslations('admin');
  return (
    <div aria-busy="true" aria-label={t('common.loading')} className="flex flex-col gap-6">
      <div className="bg-surface-2 h-8 w-48 animate-pulse rounded motion-reduce:animate-none" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="bg-surface-2 h-24 animate-pulse rounded-[var(--radius-card)] motion-reduce:animate-none"
          />
        ))}
      </div>
      <div className="bg-surface-2 h-48 animate-pulse rounded-[var(--radius-card)] motion-reduce:animate-none" />
    </div>
  );
}
