'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { PaywallSheet } from '@/components/billing/paywall-sheet';
import { Button } from '@/components/ui/button';
import type { DisplayedPlan } from '@/lib/billing/pricing';
import { OriginalPurchaseButton } from './original-purchase-button';

type OriginalLockedActionsProps = {
  originalId: string;
  priceIdr: number;
  clientKey: string | null;
  snapUrl: string;
  returnPath: string;
  /** Server-provided plans keep the paywall from calling the server on open. */
  plans: DisplayedPlan[];
  className?: string;
};

/**
 * E13-02: the two ways past a locked module — buy this Original, or upgrade to
 * Pro. Reuses the existing M8 paywall sheet.
 */
export function OriginalLockedActions({
  originalId,
  priceIdr,
  clientKey,
  snapUrl,
  returnPath,
  plans,
  className,
}: OriginalLockedActionsProps) {
  const t = useTranslations('originals');
  const [paywallOpen, setPaywallOpen] = useState(false);

  return (
    <div className={className ?? 'flex flex-wrap items-start gap-2'}>
      <OriginalPurchaseButton
        originalId={originalId}
        priceIdr={priceIdr}
        clientKey={clientKey}
        snapUrl={snapUrl}
        returnPath={returnPath}
      />
      <Button type="button" variant="outline" onClick={() => setPaywallOpen(true)}>
        {t('detail.actions.upgrade')}
      </Button>
      <PaywallSheet
        open={paywallOpen}
        onOpenChange={setPaywallOpen}
        plans={plans}
        clientKey={clientKey}
        snapUrl={snapUrl}
      />
    </div>
  );
}
