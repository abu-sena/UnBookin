'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BookOpenIcon } from 'lucide-react';
import { EmptyState } from '@/components/ui-kit/empty-state';
import { Progress } from '@/components/ui/progress';
import type { OriginalInProgress } from '@/lib/learning/queries';

type OriginalLibrarySectionProps = {
  items: OriginalInProgress[];
};

/** E13-02: the "Originals" slice of the library, with a real empty-state link. */
export function OriginalLibrarySection({ items }: OriginalLibrarySectionProps) {
  const t = useTranslations('originals');

  return (
    <section className="flex flex-col gap-3" aria-labelledby="library-originals-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="library-originals-title" className="text-h2">
          {t('library.title')}
        </h2>
        <Link
          href="/originals"
          className="text-small text-primary inline-flex min-h-11 items-center font-medium"
        >
          {t('library.explore')}
        </Link>
      </div>
      <p className="text-small text-text-muted">{t('library.description')}</p>

      {items.length === 0 ? (
        <EmptyState
          icon={BookOpenIcon}
          message={t('library.empty.message')}
          actionLabel={t('library.empty.action')}
          actionHref="/originals"
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const total = Math.max(0, item.modulesTotal);
            const read = Math.min(Math.max(0, item.modulesRead), total);
            const percent = total === 0 ? 0 : Math.round((read / total) * 100);
            return (
              <li key={item.originalId}>
                <Link
                  href={`/originals/${item.slug}`}
                  className="border-border bg-surface focus-visible:border-ring focus-visible:ring-ring/50 flex min-h-[44px] flex-col gap-2 rounded-[var(--radius-card)] border p-3 shadow-[var(--shadow-card)] outline-none focus-visible:ring-[3px]"
                >
                  <div className="flex flex-col gap-1">
                    <h3 className="text-h3 [overflow-wrap:anywhere] break-words">{item.title}</h3>
                    <p className="text-small text-text-muted [overflow-wrap:anywhere] break-words">
                      {t('library.author', { name: item.authorName })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Progress
                      value={percent}
                      aria-label={t('library.progress', { read, total })}
                      className="h-1.5 flex-1"
                    />
                    <span className="text-caption text-text-muted tabular-nums">
                      {t('library.progress', { read, total })}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
