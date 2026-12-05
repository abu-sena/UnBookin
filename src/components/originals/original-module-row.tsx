'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LockIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type OriginalModuleRowData = {
  title: string;
  summary: string | null;
  estimatedMinutes: number | null;
  isSample: boolean;
};

type OriginalModuleRowProps = {
  index: number;
  module: OriginalModuleRowData;
  /** Reader link when the module is inside the user's access window. */
  href?: string | null;
  accessible: boolean;
  /** Buy/upgrade actions rendered in place of a link for a locked module. */
  lockedAction?: ReactNode;
  className?: string;
};

/**
 * E13-02: module list entry. An open module links to the reader; a locked but
 * visible module shows a lock and the buy/upgrade actions instead of a link.
 */
export function OriginalModuleRow({
  index,
  module,
  href,
  accessible,
  lockedAction,
  className,
}: OriginalModuleRowProps) {
  const t = useTranslations('originals');
  const open = accessible && Boolean(href);

  const body = (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-caption text-text-muted tabular-nums">{index + 1}</span>
        <h3 className="text-small min-w-0 font-semibold [overflow-wrap:anywhere] break-words">
          {module.title}
        </h3>
        {module.isSample ? (
          <Badge variant="outline" className="border-success/30 bg-success/10 text-success">
            {t('detail.sampleBadge')}
          </Badge>
        ) : null}
        {!open ? (
          <Badge variant="outline" className="border-border bg-surface-2 text-text-muted">
            <LockIcon aria-hidden="true" />
            {t('detail.lockedBadge')}
          </Badge>
        ) : null}
      </div>
      {module.summary ? (
        <p className="text-small text-text-muted [overflow-wrap:anywhere] break-words">
          {module.summary}
        </p>
      ) : null}
      {module.estimatedMinutes !== null ? (
        <span className="text-caption text-text-muted tabular-nums">
          {t('detail.minutes', { minutes: module.estimatedMinutes })}
        </span>
      ) : null}
    </div>
  );

  return (
    <li
      className={cn(
        'border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-3',
        className,
      )}
    >
      {open && href ? (
        <Link
          href={href}
          className="focus-visible:border-ring focus-visible:ring-ring/50 -m-1 flex min-h-[44px] items-start rounded-[var(--radius-input)] border-transparent p-1 outline-none focus-visible:ring-[3px]"
        >
          {body}
        </Link>
      ) : (
        body
      )}
      {!open && lockedAction ? <div className="pl-1">{lockedAction}</div> : null}
    </li>
  );
}
