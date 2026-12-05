import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/ui-kit/page-header';
import { CatalogManager } from '@/components/admin/catalog-manager';
import { adminErrorKey } from '@/components/admin/errors';
import {
  fetchBadges,
  fetchDomains,
  fetchInterests,
  fetchMissionTemplates,
  fetchPlans,
} from '@/lib/admin/actions';

export default async function AdminCatalogPage() {
  const [t, tErrors, interests, domains, badges, missions, plans] = await Promise.all([
    getTranslations('admin'),
    getTranslations('adminErrors'),
    fetchInterests(),
    fetchDomains(),
    fetchBadges(),
    fetchMissionTemplates(),
    fetchPlans(),
  ]);

  const failed = [interests, domains, badges, missions, plans].find((result) => !result.ok);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('catalog.title')} description={t('catalog.description')} />
      {failed && !failed.ok ? (
        <p role="alert" className="text-small text-danger">
          {t('catalog.error')} {tErrors(adminErrorKey(failed.error))}
        </p>
      ) : interests.ok && domains.ok && badges.ok && missions.ok && plans.ok ? (
        <CatalogManager
          interests={interests.data.map((row) => ({
            id: row.id,
            name: row.name,
            slug: row.slug,
            isActive: row.isActive,
            sortOrder: row.sortOrder,
          }))}
          domains={domains.data.map((row) => ({
            id: row.id,
            interestId: row.interestId,
            name: row.name,
            slug: row.slug,
            sortOrder: row.sortOrder,
          }))}
          badges={badges.data.map((row) => ({
            id: row.id,
            name: row.name,
            slug: row.slug,
            tier: row.tier,
            rule: row.rule,
          }))}
          missions={missions.data.map((row) => ({
            id: row.id,
            title: row.title,
            slug: row.slug,
            type: row.type,
            target: row.target,
            xpReward: row.xpReward,
          }))}
          plans={plans.data.map((row) => ({
            id: row.id,
            code: row.code,
            name: row.name,
            priceIdr: row.priceIdr,
            interval: row.interval,
            isActive: row.isActive,
            limits: row.limits,
          }))}
        />
      ) : null}
    </div>
  );
}
