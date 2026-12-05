'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2Icon } from 'lucide-react';
import type { ReactNode } from 'react';
import { TanyaMentorButton } from '@/components/mentor/tanya-mentor-button';
import { ModulePath } from '@/components/module/path-node';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import type { UnbookPath } from '@/lib/learning/queries';

export type UnbookPathOriginal = {
  authorName: string;
  full: boolean;
  /** Buy/upgrade actions supplied by the server only for a locked reader. */
  lockedAction?: ReactNode;
};

type UnbookPathViewProps = {
  path: UnbookPath;
  /** Present when this Unbook belongs to a public Original. */
  original?: UnbookPathOriginal;
};

/** E4-01/E13-02: title, big idea, progress, the vertical path and Lanjutkan. */
export function UnbookPathView({ path, original }: UnbookPathViewProps) {
  const t = useTranslations('reader.unbook');
  const tOriginal = useTranslations('originals.path');
  const router = useRouter();
  const percent =
    path.modulesTotal === 0 ? 0 : Math.round((path.modulesDone / path.modulesTotal) * 100);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 break-words">{path.title}</h1>
        {original ? (
          <p className="text-small text-text-muted break-words">
            {tOriginal('author', { name: original.authorName })}
          </p>
        ) : null}
        {path.bigIdea ? (
          <p className="text-reading text-text-muted break-words">{path.bigIdea}</p>
        ) : null}
      </header>

      <section className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4">
        <p className="text-h3 tabular-nums">
          {t('progress', { done: path.modulesDone, total: path.modulesTotal })}
        </p>
        <Progress
          value={percent}
          aria-label={t('progressAria', {
            done: path.modulesDone,
            total: path.modulesTotal,
          })}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-h2">{t('pathTitle')}</h2>
        <ModulePath
          nodes={path.modules.map((module) => ({
            id: module.moduleId,
            title: module.title,
            minutes: module.estimatedMinutes ?? 0,
            state: module.state,
          }))}
          onSelect={(index) => {
            const node = path.modules[index];
            if (node) router.push(`/unbook/${path.unbookId}/module/${node.moduleId}`);
          }}
        />
      </section>

      {original && !original.full && original.lockedAction ? (
        <section className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-h3">{tOriginal('lockedTitle')}</h2>
            <p className="text-small text-text-muted">{tOriginal('lockedBody')}</p>
          </div>
          {original.lockedAction}
        </section>
      ) : null}

      <div className="bg-background/95 border-border sticky bottom-24 z-20 -mx-4 mt-2 flex flex-wrap items-center gap-3 border-t px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
        {path.continueModuleId ? (
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href={`/unbook/${path.unbookId}/module/${path.continueModuleId}`}>
              {t('continue')}
            </Link>
          </Button>
        ) : (
          <div className="border-success/30 bg-success/5 flex w-full items-start gap-3 rounded-[var(--radius-card)] border p-4">
            <CheckCircle2Icon className="text-success mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-small font-semibold">{t('allDoneTitle')}</p>
              <p className="text-small text-text-muted">{t('allDoneBody')}</p>
            </div>
          </div>
        )}
        <TanyaMentorButton unbookId={path.unbookId} className="w-full sm:w-auto" />
      </div>
    </div>
  );
}
