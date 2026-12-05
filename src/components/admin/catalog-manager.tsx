'use client';

import { useTranslations } from 'next-intl';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CatalogInterests } from './catalog-interests';
import { CatalogDomains } from './catalog-domains';
import { CatalogBadges } from './catalog-badges';
import { CatalogMissions } from './catalog-missions';
import { CatalogPlans } from './catalog-plans';
import type {
  BadgeItem,
  DomainItem,
  InterestItem,
  MissionItem,
  PlanItem,
} from './catalog-types';

type CatalogManagerProps = {
  interests: InterestItem[];
  domains: DomainItem[];
  badges: BadgeItem[];
  missions: MissionItem[];
  plans: PlanItem[];
};

/** E16-04: tabs for interests, domains, badges, missions and plans. */
export function CatalogManager({
  interests,
  domains,
  badges,
  missions,
  plans,
}: CatalogManagerProps) {
  const t = useTranslations('admin');
  return (
    <Tabs defaultValue="interests" className="w-full">
      <TabsList variant="line" className="w-full flex-wrap justify-start">
        <TabsTrigger value="interests">{t('catalog.tabs.interests')}</TabsTrigger>
        <TabsTrigger value="domains">{t('catalog.tabs.domains')}</TabsTrigger>
        <TabsTrigger value="badges">{t('catalog.tabs.badges')}</TabsTrigger>
        <TabsTrigger value="missions">{t('catalog.tabs.missions')}</TabsTrigger>
        <TabsTrigger value="plans">{t('catalog.tabs.plans')}</TabsTrigger>
      </TabsList>

      <TabsContent value="interests" className="pt-4">
        <CatalogInterests items={interests} />
      </TabsContent>
      <TabsContent value="domains" className="pt-4">
        <CatalogDomains items={domains} interests={interests} />
      </TabsContent>
      <TabsContent value="badges" className="pt-4">
        <CatalogBadges items={badges} />
      </TabsContent>
      <TabsContent value="missions" className="pt-4">
        <CatalogMissions items={missions} />
      </TabsContent>
      <TabsContent value="plans" className="pt-4">
        <CatalogPlans items={plans} />
      </TabsContent>
    </Tabs>
  );
}
