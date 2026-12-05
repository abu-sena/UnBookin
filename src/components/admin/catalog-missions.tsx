'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addMissionTemplate } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { AdminField } from './admin-field';
import type { MissionItem } from './catalog-types';

const TYPES = ['learn', 'review', 'apply'] as const;

export function CatalogMissions({ items }: { items: MissionItem[] }) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [type, setType] = useState<(typeof TYPES)[number]>('learn');
  const [target, setTarget] = useState('1');
  const [xpReward, setXpReward] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await addMissionTemplate({
      slug,
      title,
      type,
      target: Number(target),
      xpReward: Number(xpReward),
    });
    if (result.ok) {
      router.refresh();
      setTitle('');
      setSlug('');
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
        <AdminField label={t('catalog.fields.title')} htmlFor="mission-title">
          <Input id="mission-title" value={title} onChange={(e) => setTitle(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.slug')} htmlFor="mission-slug">
          <Input id="mission-slug" value={slug} onChange={(e) => setSlug(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.type')} htmlFor="mission-type">
          <select
            id="mission-type"
            value={type}
            onChange={(e) => setType(e.target.value as (typeof TYPES)[number])}
            className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
          >
            {TYPES.map((option) => (
              <option key={option} value={option}>
                {t(`catalog.missions.typeOptions.${option}`)}
              </option>
            ))}
          </select>
        </AdminField>
        <AdminField label={t('catalog.fields.target')} htmlFor="mission-target">
          <Input id="mission-target" type="number" min={1} value={target} onChange={(e) => setTarget(e.target.value)} className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.xpReward')} htmlFor="mission-xp">
          <Input id="mission-xp" type="number" min={0} value={xpReward} onChange={(e) => setXpReward(e.target.value)} className="min-h-11" />
        </AdminField>
        <div className="flex items-end">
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
        <p className="text-small text-text-muted">{t('catalog.missions.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="border-border bg-surface rounded-[var(--radius-button)] border px-3 py-2 text-small">
              {item.title}{' '}
              <span className="text-text-muted">
                · {t(`catalog.missions.typeOptions.${item.type}`)} · {item.target} · {item.xpReward} XP
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
