import type { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '@/messages/id.json';
import type { DisplayedPlan } from '@/lib/billing/pricing';
import type { OriginalCatalogItem, OriginalDetail } from '@/lib/originals/queries';

export const PLANS: DisplayedPlan[] = [
  { code: 'free', name: 'Gratis', priceIdr: 0, interval: 'month', savingsPct: null },
  { code: 'pro_monthly', name: 'Pro Bulanan', priceIdr: 59000, interval: 'month', savingsPct: null },
  {
    code: 'pro_yearly',
    name: 'Pro Tahunan',
    priceIdr: 449000,
    interval: 'year',
    savingsPct: 37,
  },
];

export const CATALOG_ITEM: OriginalCatalogItem = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'fokus-dalam',
  title: 'Fokus Dalam',
  authorName: 'Nadia Putri',
  coverUrl: null,
  interest: { slug: 'produktivitas', name: 'Produktivitas' },
  moduleCount: 6,
  estimatedMinutes: 84,
  priceIdr: 129000,
};

export const ORIGINAL_DETAIL: OriginalDetail = {
  id: CATALOG_ITEM.id,
  slug: CATALOG_ITEM.slug,
  title: CATALOG_ITEM.title,
  authorName: CATALOG_ITEM.authorName,
  description: 'Panduan menjaga fokus.',
  coverUrl: null,
  priceIdr: CATALOG_ITEM.priceIdr,
  sampleModuleCount: 1,
  interest: CATALOG_ITEM.interest,
  modules: [
    {
      moduleId: '33333333-3333-4333-8333-333333333333',
      title: 'Mulai dari satu prioritas',
      summary: 'Menemukan satu hal yang paling penting.',
      estimatedMinutes: 12,
      isSample: true,
    },
    {
      moduleId: '44444444-4444-4444-8444-444444444444',
      title: 'Menjaga fokus saat ramai',
      summary: 'Mempertahankan fokus di tengah gangguan.',
      estimatedMinutes: 18,
      isSample: false,
    },
  ],
};

/** Match text whose whitespace (including the IDR non-breaking space) varies. */
export function textPattern(value: string): RegExp {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped.replace(/\s+/g, '\\s+'));
}

export function wrap(node: ReactNode) {
  return (
    <NextIntlClientProvider locale="id" messages={messages}>
      {node}
    </NextIntlClientProvider>
  );
}
