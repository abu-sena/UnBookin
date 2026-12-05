'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { DisplayedPlan } from '@/lib/billing/pricing';
import { OriginalLockedActions } from './original-locked-actions';
import { OriginalStartButton } from './original-start-button';

export type OriginalAccessState = 'signedOut' | 'sample' | 'plan' | 'purchase';

type OriginalDetailActionsProps = {
  state: OriginalAccessState;
  originalId: string;
  unbookId: string;
  priceIdr: number;
  clientKey: string | null;
  snapUrl: string;
  plans: DisplayedPlan[];
  /** Unknown/unattached Unbook: sample content cannot be opened yet. */
  canStart?: boolean;
  returnPath: string;
};

/**
 * E13-02: exactly one primary path per access state. Signed-out readers are
 * sent back to this page after signing in.
 */
export function OriginalDetailActions({
  state,
  originalId,
  unbookId,
  priceIdr,
  clientKey,
  snapUrl,
  plans,
  canStart = true,
  returnPath,
}: OriginalDetailActionsProps) {
  const t = useTranslations('originals');

  if (state === 'signedOut') {
    return (
      <Button asChild size="lg" className="w-full sm:w-auto">
        <Link href={`/masuk?callbackUrl=${encodeURIComponent(returnPath)}`}>
          {t('detail.actions.signIn')}
        </Link>
      </Button>
    );
  }

  if (state === 'sample') {
    return (
      <div className="flex flex-col gap-3">
        {canStart ? (
          <OriginalStartButton
            originalId={originalId}
            unbookId={unbookId}
            label={t('detail.actions.trySample')}
            className="min-h-12 w-full sm:w-auto"
          />
        ) : null}
        <OriginalLockedActions
          originalId={originalId}
          priceIdr={priceIdr}
          clientKey={clientKey}
          snapUrl={snapUrl}
          returnPath={returnPath}
          plans={plans}
        />
      </div>
    );
  }

  return (
    <OriginalStartButton
      originalId={originalId}
      unbookId={unbookId}
      label={state === 'purchase' ? t('detail.actions.continue') : t('detail.actions.start')}
      className="min-h-12 w-full sm:w-auto"
    />
  );
}
