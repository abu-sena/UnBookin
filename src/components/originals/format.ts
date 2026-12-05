/** Client-safe formatting helpers for the Originals screens (no server imports). */

/** Deterministic `id-ID` IDR amount, e.g. `Rp 129.000`. */
export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * E13-01: a paid Original shows its price; a free/included one shows the
 * "Termasuk Pro" label instead of a meaningless "Rp 0".
 */
export function formatOriginalPrice(priceIdr: number, includedLabel: string): string {
  return priceIdr > 0 ? formatIdr(priceIdr) : includedLabel;
}
