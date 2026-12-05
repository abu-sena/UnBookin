'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { OriginalCatalogItem, OriginalModuleSummary } from '@/lib/originals/queries';
import { formatOriginalPrice } from './format';
import { OriginalCard } from './original-card';
import { OriginalModuleRow } from './original-module-row';

const fixtureCard: OriginalCatalogItem = {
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

const sampleModule: OriginalModuleSummary = {
  moduleId: '33333333-3333-4333-8333-333333333333',
  title: 'Mulai dari satu prioritas',
  summary: 'Menemukan satu hal yang paling penting hari ini.',
  estimatedMinutes: 12,
  isSample: true,
};

const lockedModule: OriginalModuleSummary = {
  moduleId: '44444444-4444-4444-8444-444444444444',
  title: 'Menjaga fokus saat ramai',
  summary: 'Strategi mempertahankan fokus di tengah gangguan.',
  estimatedMinutes: 18,
  isSample: false,
};

/** `dev/ui` only: Originals components with sample data, no server calls. */
export function OriginalsShowcase() {
  const t = useTranslations('originals.devUi');
  const tCatalog = useTranslations('originals.catalog');
  const tDetail = useTranslations('originals.detail');
  const price = formatOriginalPrice(fixtureCard.priceIdr, tCatalog('includedInPro'));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-h2">{t('title')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-body text-text-muted">{t('description')}</p>

        <section className="flex flex-col gap-2">
          <h3 className="text-h3">{t('catalogTitle')}</h3>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <OriginalCard item={fixtureCard} />
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="text-h3">{t('detailTitle')}</h3>
          <div className="flex flex-col gap-2">
            <p className="text-caption text-text-muted">{t('signedOut')}</p>
            <Button variant="outline" disabled className="w-fit">
              {tDetail('actions.signIn')}
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-caption text-text-muted">{t('sample')}</p>
            <div className="flex flex-wrap gap-2">
              <Button disabled className="w-fit">
                {tDetail('actions.trySample')}
              </Button>
              <Button variant="outline" disabled className="w-fit">
                {tDetail('actions.buy', { price })}
              </Button>
              <Button variant="outline" disabled className="w-fit">
                {tDetail('actions.upgrade')}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled className="w-fit">
              {tDetail('actions.start')}
            </Button>
            <Button disabled variant="outline" className="w-fit">
              {tDetail('actions.continue')}
            </Button>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-h3">{t('lockedTitle')}</h3>
          <ul className="flex flex-col gap-3">
            <OriginalModuleRow
              index={0}
              module={sampleModule}
              accessible
              href="/originals/fokus-dalam"
            />
            <OriginalModuleRow
              index={1}
              module={lockedModule}
              accessible={false}
              lockedAction={
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" disabled>
                    {tDetail('actions.buy', { price })}
                  </Button>
                  <Button variant="outline" disabled>
                    {tDetail('actions.upgrade')}
                  </Button>
                </div>
              }
            />
          </ul>
        </section>
      </CardContent>
    </Card>
  );
}
