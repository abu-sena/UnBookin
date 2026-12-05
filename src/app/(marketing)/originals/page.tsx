import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { BookOpenIcon, SearchXIcon } from 'lucide-react';
import { InterestChips, type InterestChip } from '@/components/originals/interest-chips';
import { OriginalCard } from '@/components/originals/original-card';
import { EmptyState } from '@/components/ui-kit/empty-state';
import { PageHeader } from '@/components/ui-kit/page-header';
import { listPublishedOriginals } from '@/lib/originals/queries';

type OriginalsCatalogPageProps = {
  // Next.js 16: `searchParams` is async.
  searchParams: Promise<{ interest?: string | string[] }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('originals.catalog');
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    openGraph: {
      title: t('metaTitle'),
      description: t('metaDescription'),
      type: 'website',
      url: '/originals',
    },
  };
}

function uniqueInterests(
  items: Awaited<ReturnType<typeof listPublishedOriginals>>,
): InterestChip[] {
  const seen = new Map<string, InterestChip>();
  for (const item of items) {
    if (!seen.has(item.interest.slug)) seen.set(item.interest.slug, item.interest);
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/** E13-01: public, indexable Originals catalog with interest filter chips. */
export default async function OriginalsCatalogPage({ searchParams }: OriginalsCatalogPageProps) {
  const [t, params] = await Promise.all([
    getTranslations('originals.catalog'),
    searchParams,
  ]);

  const rawInterest = typeof params.interest === 'string' ? params.interest.trim() : '';
  const items = await listPublishedOriginals();
  const interests = uniqueInterests(items);
  const active = interests.some((interest) => interest.slug === rawInterest)
    ? rawInterest
    : '';
  const visible = active ? items.filter((item) => item.interest.slug === active) : items;

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader title={t('title')} description={t('description')} />

      {items.length > 0 ? (
        <InterestChips
          interests={interests}
          active={active}
          allLabel={t('allInterests')}
          label={t('filterLabel')}
        />
      ) : null}

      {visible.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <OriginalCard key={item.id} item={item} />
          ))}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookOpenIcon}
          message={t('empty.message')}
          actionLabel={t('empty.action')}
          actionHref="/"
        />
      ) : (
        <EmptyState
          icon={SearchXIcon}
          message={t('noMatches.message')}
          actionLabel={t('noMatches.action')}
          actionHref="/originals"
        />
      )}
    </div>
  );
}
