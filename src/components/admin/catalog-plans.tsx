'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { editPlan } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { AdminField } from './admin-field';
import type { PlanItem } from './catalog-types';

type Interval = 'month' | 'year';

export function CatalogPlans({ items }: { items: PlanItem[] }) {
  const t = useTranslations('admin');
  return (
    <div className="flex flex-col gap-4">
      <p className="border-border bg-surface-2 text-small rounded-[var(--radius-card)] border p-3">
        {t('catalog.plans.priceNote')}
      </p>
      {items.length === 0 ? (
        <p className="text-small text-text-muted">{t('catalog.plans.empty')}</p>
      ) : (
        items.map((plan) => <PlanRow key={plan.id} plan={plan} />)
      )}
    </div>
  );
}

function PlanRow({ plan }: { plan: PlanItem }) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [name, setName] = useState(plan.name);
  const [priceIdr, setPriceIdr] = useState(String(plan.priceIdr));
  const [interval, setInterval] = useState<Interval>(
    plan.interval === 'year' ? 'year' : 'month',
  );
  const [isActive, setIsActive] = useState(plan.isActive);
  const [limits, setLimits] = useState(JSON.stringify(plan.limits, null, 2));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setSaved(false);
    let parsedLimits: unknown;
    try {
      parsedLimits = JSON.parse(limits);
    } catch {
      setError('invalidInput');
      return;
    }
    setSaving(true);
    const result = await editPlan({
      id: plan.id,
      name,
      priceIdr: Number(priceIdr),
      interval,
      isActive,
      limits: parsedLimits,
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
      <div className="grid gap-3 sm:grid-cols-2">
        <AdminField label={t('catalog.fields.code')} htmlFor={`plan-code-${plan.id}`} hint={t('catalog.plans.codeReadOnly')}>
          <Input id={`plan-code-${plan.id}`} value={plan.code} readOnly aria-label={t('catalog.fields.code')} className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.name')} htmlFor={`plan-name-${plan.id}`}>
          <Input id={`plan-name-${plan.id}`} value={name} onChange={(e) => setName(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.priceIdr')} htmlFor={`plan-price-${plan.id}`}>
          <Input id={`plan-price-${plan.id}`} type="number" min={0} value={priceIdr} onChange={(e) => setPriceIdr(e.target.value)} className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.interval')} htmlFor={`plan-interval-${plan.id}`}>
          <select
            id={`plan-interval-${plan.id}`}
            value={interval}
            onChange={(e) => setInterval(e.target.value as Interval)}
            className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
          >
            <option value="month">{t('catalog.plans.intervalMonth')}</option>
            <option value="year">{t('catalog.plans.intervalYear')}</option>
          </select>
        </AdminField>
      </div>
      <AdminField label={t('catalog.fields.limits')} htmlFor={`plan-limits-${plan.id}`}>
        <Textarea
          id={`plan-limits-${plan.id}`}
          rows={6}
          value={limits}
          onChange={(e) => setLimits(e.target.value)}
          className="font-mono text-caption"
        />
      </AdminField>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 items-center gap-2 text-small">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          {t('common.active')}
        </label>
        <Button type="submit" className="min-h-11" disabled={saving}>
          {saving ? t('catalog.plans.saving') : t('catalog.plans.save')}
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
