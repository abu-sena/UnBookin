'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { addBadge } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { AdminField } from './admin-field';
import type { BadgeItem } from './catalog-types';

const TIERS = ['bronze', 'silver', 'gold'] as const;
const DEFAULT_RULE = '{\n  "kind": "streak",\n  "gte": 7\n}';

export function CatalogBadges({ items }: { items: BadgeItem[] }) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('');
  const [tier, setTier] = useState<(typeof TIERS)[number]>('bronze');
  const [rule, setRule] = useState(DEFAULT_RULE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    let parsedRule: unknown;
    try {
      parsedRule = JSON.parse(rule);
    } catch {
      setError('invalidInput');
      return;
    }
    setSaving(true);
    const result = await addBadge({ slug, name, description, icon, tier, rule: parsedRule });
    if (result.ok) {
      router.refresh();
      setName('');
      setSlug('');
      setDescription('');
      setIcon('');
    } else {
      setError(adminErrorKey(result.error));
    }
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={submit}
        className="border-border bg-surface grid gap-3 rounded-[var(--radius-card)] border p-4 sm:grid-cols-2"
      >
        <AdminField label={t('catalog.fields.name')} htmlFor="badge-name">
          <Input id="badge-name" value={name} onChange={(e) => setName(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.slug')} htmlFor="badge-slug">
          <Input id="badge-slug" value={slug} onChange={(e) => setSlug(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.icon')} htmlFor="badge-icon">
          <Input id="badge-icon" value={icon} onChange={(e) => setIcon(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.tier')} htmlFor="badge-tier">
          <select
            id="badge-tier"
            value={tier}
            onChange={(e) => setTier(e.target.value as (typeof TIERS)[number])}
            className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
          >
            {TIERS.map((option) => (
              <option key={option} value={option}>
                {t(`catalog.badges.tierOptions.${option}`)}
              </option>
            ))}
          </select>
        </AdminField>
        <div className="sm:col-span-2">
          <AdminField label={t('catalog.fields.description')} htmlFor="badge-description">
            <Textarea id="badge-description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} required />
          </AdminField>
        </div>
        <div className="sm:col-span-2">
          <AdminField label={t('catalog.fields.rule')} htmlFor="badge-rule" hint={t('catalog.badges.ruleHint')}>
            <Textarea id="badge-rule" rows={4} value={rule} onChange={(e) => setRule(e.target.value)} className="font-mono text-caption" />
          </AdminField>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" className="min-h-11" disabled={saving}>
            {saving ? t('common.creating') : t('common.create')}
          </Button>
        </div>
        {error ? (
          <p role="alert" className="text-danger text-small sm:col-span-2">
            {tErrors(adminErrorKey(error))}
          </p>
        ) : null}
      </form>

      {items.length === 0 ? (
        <p className="text-small text-text-muted">{t('catalog.badges.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="border-border bg-surface flex items-center justify-between gap-2 rounded-[var(--radius-button)] border px-3 py-2 text-small">
              <span>{item.name} <span className="text-text-muted">· {item.slug}</span></span>
              <span className="text-caption text-text-muted">{t(`catalog.badges.tierOptions.${item.tier}`)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
