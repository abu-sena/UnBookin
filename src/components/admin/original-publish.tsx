'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { publishOriginal } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';

type OriginalPublishProps = {
  originalId: string;
  published: boolean;
  /** Unbook status; `null` means no manuscript is attached yet. */
  unbookStatus: string | null;
  takenDown: boolean;
};

/** E13-03: publishing requires a ready, non-taken-down Unbook. */
export function OriginalPublish({
  originalId,
  published,
  unbookStatus,
  takenDown,
}: OriginalPublishProps) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = unbookStatus === 'ready' && !takenDown;
  const disabled = working || (published ? false : !ready);

  const note = published
    ? t('originals.detail.publishedNote')
    : unbookStatus === null
      ? t('originals.detail.notAttached')
      : !ready
        ? t('originals.detail.notReady')
        : t('originals.detail.unpublishedNote');

  async function toggle() {
    if (working) return;
    setWorking(true);
    setError(null);
    const result = await publishOriginal({ originalId, published: !published });
    if (result.ok) {
      router.refresh();
    } else {
      setError(adminErrorKey(result.error));
    }
    setWorking(false);
  }

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4">
      <div>
        <h2 className="text-h3">{t('originals.detail.publishTitle')}</h2>
        <p className="text-small text-text-muted">{t('originals.detail.publishDescription')}</p>
      </div>
      <p className={ready || published ? 'text-small text-text-muted' : 'text-small text-warning'}>
        {note}
      </p>
      {error ? (
        <p role="alert" className="text-danger text-small">
          {tErrors(adminErrorKey(error))}
        </p>
      ) : null}
      <Button
        type="button"
        variant={published ? 'outline' : 'default'}
        className="min-h-11 w-fit"
        disabled={disabled}
        onClick={() => void toggle()}
      >
        {working
          ? t('originals.detail.publishing')
          : published
            ? t('originals.detail.unpublish')
            : t('originals.detail.publish')}
      </Button>
    </section>
  );
}
