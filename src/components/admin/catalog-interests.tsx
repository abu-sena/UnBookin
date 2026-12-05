'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { addInterest } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { AdminField } from './admin-field';
import type { InterestItem } from './catalog-types';

export function CatalogInterests({ items }: { items: InterestItem[] }) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [colorToken, setColorToken] = useState('--primary');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await addInterest({
      slug,
      name,
      colorToken,
      isActive,
      sortOrder: Number(sortOrder),
      ...(description.trim() ? { description } : {}),
    });
    if (result.ok) {
      router.refresh();
      setName('');
      setSlug('');
      setDescription('');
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
        <AdminField label={t('catalog.fields.name')} htmlFor="interest-name">
          <Input id="interest-name" value={name} onChange={(e) => setName(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.slug')} htmlFor="interest-slug">
          <Input id="interest-slug" value={slug} onChange={(e) => setSlug(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.colorToken')} htmlFor="interest-color" hint={t('catalog.interests.colorHint')}>
          <Input id="interest-color" value={colorToken} onChange={(e) => setColorToken(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.sortOrder')} htmlFor="interest-sort">
          <Input id="interest-sort" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="min-h-11" />
        </AdminField>
        <div className="sm:col-span-2">
          <AdminField label={t('catalog.fields.description')} htmlFor="interest-description">
            <Textarea id="interest-description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </AdminField>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-small">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          {t('common.active')}
        </label>
        <div className="flex items-end gap-2">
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
        <p className="text-small text-text-muted">{t('catalog.interests.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="border-border bg-surface flex items-center justify-between gap-2 rounded-[var(--radius-button)] border px-3 py-2">
              <span className="text-small">
                {item.name} <span className="text-text-muted">· {item.slug}</span>
              </span>
              <span className="text-caption text-text-muted">
                {item.isActive ? t('common.active') : t('common.inactive')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
