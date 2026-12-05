'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronLeftIcon, LockIcon } from 'lucide-react';
import type { DisplayedPlan } from '@/lib/billing/pricing';
import { OriginalLockedActions } from './original-locked-actions';

type OriginalLockedModuleNoticeProps = {
  originalId: string;
  slug: string;
  title: string;
  moduleTitle: string;
  priceIdr: number;
  clientKey: string | null;
  snapUrl: string;
  plans: DisplayedPlan[];
};

/** E13-02: a locked-but-visible module URL shows a calm buy/upgrade notice. */
export function OriginalLockedModuleNotice({
  originalId,
  slug,
  title,
  moduleTitle,
  priceIdr,
  clientKey,
  snapUrl,
  plans,
}: OriginalLockedModuleNoticeProps) {
  const t = useTranslations('originals.lockedModule');
  const returnPath = `/originals/${slug}`;

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-4 py-6">
      <Link
        href={`/originals/${slug}`}
        className="text-small text-text-muted hover:text-text inline-flex min-h-11 w-fit items-center gap-1"
      >
        <ChevronLeftIcon className="size-4" aria-hidden="true" />
        {t('back', { title })}
      </Link>

      <div className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-5">
        <span
          className="border-border bg-surface-2 text-text-muted flex size-12 items-center justify-center rounded-[var(--radius-full)] border"
          aria-hidden="true"
        >
          <LockIcon className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-h2">{t('title')}</h1>
          <p className="text-small text-text-muted">{moduleTitle}</p>
          <p className="text-small text-text-muted">{t('body')}</p>
        </div>
        <OriginalLockedActions
          originalId={originalId}
          priceIdr={priceIdr}
          clientKey={clientKey}
          snapUrl={snapUrl}
          returnPath={returnPath}
          plans={plans}
        />
      </div>
    </div>
  );
}
