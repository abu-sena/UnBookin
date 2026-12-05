import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/ui-kit/page-header';
import { AiConfigManager } from '@/components/admin/ai-config-manager';
import { adminErrorKey } from '@/components/admin/errors';
import { fetchAiTaskConfigs, fetchByokModels } from '@/lib/admin/actions';

export default async function AdminModelAiPage() {
  const [t, tErrors, configs, models] = await Promise.all([
    getTranslations('admin'),
    getTranslations('adminErrors'),
    fetchAiTaskConfigs(),
    fetchByokModels(),
  ]);

  const failed = [configs, models].find((result) => !result.ok);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('ai.title')} description={t('ai.description')} />
      {failed && !failed.ok ? (
        <p role="alert" className="text-small text-danger">
          {t('ai.error')} {tErrors(adminErrorKey(failed.error))}
        </p>
      ) : configs.ok && models.ok ? (
        <AiConfigManager
          configs={configs.data.map((row) => ({
            id: row.id,
            task: row.task,
            model: row.model,
            fallbackModel: row.fallbackModel,
            temperature: row.temperature,
            maxOutputTokens: row.maxOutputTokens,
            isActive: row.isActive,
          }))}
          models={models.data.map((row) => ({
            id: row.id,
            category: row.category,
            model: row.model,
            label: row.label,
            isActive: row.isActive,
            sortOrder: row.sortOrder,
          }))}
        />
      ) : null}
    </div>
  );
}
