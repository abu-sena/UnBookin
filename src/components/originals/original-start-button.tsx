'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { startOriginal } from '@/lib/originals/actions';

type OriginalStartButtonProps = {
  originalId: string;
  unbookId: string;
  label: string;
  variant?: 'default' | 'outline';
  className?: string;
};

/**
 * E13-02: `startOriginal` decides access on the server, then the reader opens
 * the first module of the Original's Unbook.
 */
export function OriginalStartButton({
  originalId,
  unbookId,
  label,
  variant = 'default',
  className,
}: OriginalStartButtonProps) {
  const t = useTranslations('originals');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function start() {
    if (busy) return;
    setBusy(true);
    setError(false);
    const result = await startOriginal({ originalId });
    if (!result.ok) {
      setBusy(false);
      setError(true);
      return;
    }
    router.push(`/unbook/${unbookId}/module/${result.data.moduleId}`);
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        variant={variant}
        className={className}
        disabled={busy}
        onClick={() => void start()}
      >
        {busy ? t('detail.actions.processing') : label}
      </Button>
      {error ? (
        <p role="alert" className="text-danger text-small">
          {t('detail.actions.error')}
        </p>
      ) : null}
    </div>
  );
}
