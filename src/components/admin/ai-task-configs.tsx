'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { saveAiTaskConfig } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { AdminField } from './admin-field';
import type { TaskConfigItem } from './ai-config-types';

export function AiTaskConfigs({ items }: { items: TaskConfigItem[] }) {
  const t = useTranslations('admin');
  if (items.length === 0) {
    return <p className="text-small text-text-muted">{t('ai.taskConfigs.empty')}</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <TaskConfigRow key={item.id} item={item} />
      ))}
    </div>
  );
}

function TaskConfigRow({ item }: { item: TaskConfigItem }) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [model, setModel] = useState(item.model);
  const [fallbackModel, setFallbackModel] = useState(item.fallbackModel ?? '');
  const [temperature, setTemperature] = useState(String(item.temperature));
  const [maxTokens, setMaxTokens] = useState(String(item.maxOutputTokens));
  const [isActive, setIsActive] = useState(item.isActive);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    const result = await saveAiTaskConfig({
      task: item.task,
      model,
      fallbackModel: fallbackModel.trim() ? fallbackModel.trim() : null,
      temperature: Number(temperature),
      maxTokens: Number(maxTokens),
      isActive,
    });
    if (result.ok) {
      setSaved(true);
      router.refresh();
    } else {
      setError(adminErrorKey(result.error));
    }
    setSaving(false);
  }

  return (
    <form
      onSubmit={submit}
      className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4"
    >
      <div className="text-small font-semibold">{item.task}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AdminField label={t('ai.taskConfigs.model')} htmlFor={`ai-model-${item.id}`}>
          <Input id={`ai-model-${item.id}`} value={model} onChange={(e) => setModel(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('ai.taskConfigs.fallbackModel')} htmlFor={`ai-fallback-${item.id}`}>
          <Input id={`ai-fallback-${item.id}`} value={fallbackModel} onChange={(e) => setFallbackModel(e.target.value)} className="min-h-11" />
        </AdminField>
        <AdminField label={t('ai.taskConfigs.temperature')} htmlFor={`ai-temp-${item.id}`}>
          <Input id={`ai-temp-${item.id}`} type="number" step="0.1" min={0} max={2} value={temperature} onChange={(e) => setTemperature(e.target.value)} className="min-h-11" />
        </AdminField>
        <AdminField label={t('ai.taskConfigs.maxTokens')} htmlFor={`ai-tokens-${item.id}`}>
          <Input id={`ai-tokens-${item.id}`} type="number" min={1} value={maxTokens} onChange={(e) => setMaxTokens(e.target.value)} className="min-h-11" />
        </AdminField>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 items-center gap-2 text-small">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          {t('ai.taskConfigs.active')}
        </label>
        <Button type="submit" className="min-h-11" disabled={saving}>
          {saving ? t('ai.taskConfigs.saving') : t('ai.taskConfigs.save')}
        </Button>
        {saved ? <span role="status" className="text-success text-small">{t('common.success')}</span> : null}
      </div>
      {error ? (
        <p role="alert" className="text-danger text-small">
          {tErrors(adminErrorKey(error))}
        </p>
      ) : null}
    </form>
  );
}
