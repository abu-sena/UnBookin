import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LibraryFilterForm } from '@/components/library/library-filter-form';
import { LibraryResults } from '@/components/library/library-results';
import { OriginalLibrarySection } from '@/components/originals/original-library-section';
import { PageHeader } from '@/components/ui-kit/page-header';
import { requireUser } from '@/lib/auth/session';
import { listMyOriginalsInProgress } from '@/lib/learning/queries';
import { getMyLibrary } from '@/lib/library/query';
import { parseLibrarySearchParams, type LibrarySearchParams } from '@/lib/library/search-params';

type LibraryPageProps = {
  // Next.js 16: `searchParams` is async.
  searchParams: Promise<LibrarySearchParams>;
};

export default async function LibraryPage({ searchParams }: LibraryPageProps) {
  const params = await searchParams;
  const user = await requireUser('/library');
  const [tPages, t, tOriginals] = await Promise.all([
    getTranslations('pages'),
    getTranslations('library'),
    getTranslations('originals.library'),
  ]);

  const filters = parseLibrarySearchParams(params);
  const [data, originals] = await Promise.all([
    getMyLibrary(filters),
    listMyOriginalsInProgress({ userId: user.id }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tPages('library.title')} description={t('description')}>
        <Link
          href="/originals"
          className="text-small text-primary inline-flex min-h-11 w-fit items-center font-medium"
        >
          {tOriginals('explore')}
        </Link>
      </PageHeader>
      {data.hasAnyUnbooks ? (
        <LibraryFilterForm filters={data.filters} interests={data.interests} />
      ) : null}
      <LibraryResults items={data.items} hasAnyUnbooks={data.hasAnyUnbooks} />
      <OriginalLibrarySection items={originals} />
    </div>
  );
}
