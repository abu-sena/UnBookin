'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { runSnapCheckout } from '@/components/billing/snap-checkout';
import { Button } from '@/components/ui/button';
import { startOriginalCheckout } from '@/lib/originals/actions';
import { formatOriginalPrice } from './format';

type OriginalPurchaseButtonProps = {
  originalId: string;
  priceIdr: number;
  clientKey: string | null;
  snapUrl: string;
  /** The detail/path page the paid state should return to. */
  returnPath: string;
  variant?: 'default' | 'outline';
  className?: string;
};

/**
 * E13-02: buying a single Original reuses the M8 Snap flow. The server builds
 * the order from `originals.price_idr`; the browser only shows the payment UI.
 */
export function OriginalPurchaseButton({
  originalId,
  priceIdr,
  clientKey,
  snapUrl,
  returnPath,
  variant = 'default',
  className,
}: OriginalPurchaseButtonProps) {
  const t = useTranslations('originals');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const price = formatOriginalPrice(priceIdr, t('catalog.includedInPro'));
  const missingKey = !clientKey;

  async function buy() {
    if (busy || missingKey) return;
    setBusy(true);
    setError(false);
    const result = await startOriginalCheckout({ originalId });
    if (!result.ok) {
      setBusy(false);
      setError(true);
      return;
    }
    const outcome = await runSnapCheckout(result.data, { clientKey, snapUrl }, returnPath);
    if (outcome === 'scriptFailed' || outcome === 'unavailable') setError(true);
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        variant={variant}
        className={className}
        disabled={busy || missingKey}
        onClick={() => void buy()}
      >
        {busy ? t('detail.actions.processing') : t('detail.actions.buy', { price })}
      </Button>
      {missingKey ? (
        <p className="text-caption text-text-muted">{t('detail.actions.missingClientKey')}</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-danger text-small">
          {t('detail.actions.error')}
        </p>
      ) : null}
    </div>
  );
}
