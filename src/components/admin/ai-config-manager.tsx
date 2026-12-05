'use client';

import { useTranslations } from 'next-intl';
import { AiTaskConfigs } from './ai-task-configs';
import { AiByokModels } from './ai-byok-models';
import type { ByokModelItem, TaskConfigItem } from './ai-config-types';

type AiConfigManagerProps = {
  configs: TaskConfigItem[];
  models: ByokModelItem[];
};

/** E16-03: `ai_task_configs` table plus the allowed BYOK model list. */
export function AiConfigManager({ configs, models }: AiConfigManagerProps) {
  const t = useTranslations('admin');
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-h3">{t('ai.taskConfigs.title')}</h2>
          <p className="text-small text-text-muted">{t('ai.taskConfigs.description')}</p>
        </div>
        <AiTaskConfigs items={configs} />
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-h3">{t('ai.byok.title')}</h2>
          <p className="text-small text-text-muted">{t('ai.byok.description')}</p>
        </div>
        <AiByokModels items={models} />
      </section>
    </div>
  );
}
