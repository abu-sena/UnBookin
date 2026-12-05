'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { OriginalCatalogItem } from '@/lib/originals/queries';
import { cn } from '@/lib/utils';
import { formatOriginalPrice } from './format';

const coverVariants = [
  'bg-primary-soft text-primary',
  'bg-xp/10 text-xp',
  'bg-success/10 text-success',
  'bg-warning/10 text-warning',
  'bg-danger/10 text-danger',
] as const;

function coverVariant(title: string): string {
  let hash = 0;
  for (const character of title) {
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0;
  }
  return coverVariants[hash % coverVariants.length] ?? coverVariants[0];
}

function coverInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ? (Array.from(words[0])[0] ?? '') : '';
  const second = words[1] ? (Array.from(words[1])[0] ?? '') : '';
  return `${first}${second}`.toLocaleUpperCase('id-ID') || '?';
}

type OriginalCardProps = {
  item: OriginalCatalogItem;
};

/** E13-01: one public catalog card (cover or token placeholder + metadata). */
export function OriginalCard({ item }: OriginalCardProps) {
  const t = useTranslations('originals');
  const price = formatOriginalPrice(item.priceIdr, t('catalog.includedInPro'));

  return (
    <li className="border-border bg-surface flex min-w-0 gap-3 rounded-[var(--radius-card)] border p-3 shadow-[var(--shadow-card)]">
      <div
        aria-hidden="true"
        className={cn(
          'flex h-[88px] w-16 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-input)] px-2 text-center',
          item.coverUrl ? 'bg-surface-2' : coverVariant(item.title),
        )}
      >
        {item.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- covers live on the public storage host, not a configured Next image domain.
          <img
            src={item.coverUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <span className="text-h3 tracking-wide break-words">{coverInitials(item.title)}</span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Link
          href={`/originals/${item.slug}`}
          className="focus-visible:border-ring focus-visible:ring-ring/50 -m-1 flex min-h-[44px] flex-col items-start justify-center gap-1.5 rounded-[var(--radius-input)] border-transparent p-1 outline-none focus-visible:ring-[3px]"
        >
          <h2 className="text-h3 [overflow-wrap:anywhere] break-words">{item.title}</h2>
          <p className="text-small text-text-muted [overflow-wrap:anywhere] break-words">
            {t('catalog.author', { name: item.authorName })}
          </p>
          <div className="text-caption text-text-muted flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{item.interest.name}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{t('catalog.moduleCount', { count: item.moduleCount })}</span>
            {item.estimatedMinutes !== null ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {t('catalog.minutes', { minutes: item.estimatedMinutes })}
                </span>
              </>
            ) : null}
          </div>
          <span className="text-small font-semibold tabular-nums">{price}</span>
        </Link>
      </div>
    </li>
  );
}
