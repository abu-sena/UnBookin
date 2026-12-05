'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addByokModel } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { AdminField } from './admin-field';

const CATEGORIES = ['module_writing', 'mentor'] as const;

export function AiByokForm() {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('module_writing');
  const [model, setModel] = useState('');
  const [label, setLabel] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await addByokModel({
      category,
      model,
      label,
      sortOrder: Number(sortOrder),
      isActive,
    });
    if (result.ok) {
      router.refresh();
      setModel('');
      setLabel('');
    } else {
      setError(adminErrorKey(result.error));
    }
    setSaving(false);
  }

  return (
    <form
      onSubmit={submit}
      className="border-border bg-surface grid gap-3 rounded-[var(--radius-card)] border p-4 sm:grid-cols-2"
    >
      <div className="text-small font-semibold sm:col-span-2">{t('ai.byok.addTitle')}</div>
      <AdminField label={t('ai.byok.category')} htmlFor="byok-category">
        <select
          id="byok-category"
          value={category}
          onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])}
          className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
        >
          {CATEGORIES.map((option) => (
            <option key={option} value={option}>
              {t(`ai.byok.categoryOptions.${option}`)}
            </option>
          ))}
        </select>
      </AdminField>
      <AdminField label={t('ai.byok.model')} htmlFor="byok-model" hint={t('ai.byok.modelHint')}>
        <Input id="byok-model" value={model} onChange={(e) => setModel(e.target.value)} required className="min-h-11" />
      </AdminField>
      <AdminField label={t('ai.byok.label')} htmlFor="byok-label">
        <Input id="byok-label" value={label} onChange={(e) => setLabel(e.target.value)} required className="min-h-11" />
      </AdminField>
      <AdminField label={t('ai.byok.sortOrder')} htmlFor="byok-sort">
        <Input id="byok-sort" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="min-h-11" />
      </AdminField>
      <label className="flex min-h-11 items-center gap-2 text-small">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        {t('ai.byok.active')}
      </label>
      <div className="flex items-end">
        <Button type="submit" className="min-h-11" disabled={saving}>
          {saving ? t('ai.byok.adding') : t('ai.byok.add')}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-danger text-small sm:col-span-2">
          {tErrors(adminErrorKey(error))}
        </p>
      ) : null}
    </form>
  );
}
