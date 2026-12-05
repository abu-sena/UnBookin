'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { addDomain } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { AdminField } from './admin-field';
import type { DomainItem, InterestItem } from './catalog-types';

type CatalogDomainsProps = {
  items: DomainItem[];
  interests: InterestItem[];
};

export function CatalogDomains({ items, interests }: CatalogDomainsProps) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [interestId, setInterestId] = useState(interests[0]?.id ?? '');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !interestId) return;
    setSaving(true);
    setError(null);
    const result = await addDomain({
      interestId,
      slug,
      name,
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

  const interestName = (id: string) => interests.find((row) => row.id === id)?.name ?? id;

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={submit}
        className="border-border bg-surface grid gap-3 rounded-[var(--radius-card)] border p-4 sm:grid-cols-2"
      >
        <AdminField label={t('catalog.fields.interest')} htmlFor="domain-interest">
          <select
            id="domain-interest"
            value={interestId}
            onChange={(e) => setInterestId(e.target.value)}
            required
            className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
          >
            {interests.map((interest) => (
              <option key={interest.id} value={interest.id}>
                {interest.name}
              </option>
            ))}
          </select>
        </AdminField>
        <AdminField label={t('catalog.fields.name')} htmlFor="domain-name">
          <Input id="domain-name" value={name} onChange={(e) => setName(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.slug')} htmlFor="domain-slug">
          <Input id="domain-slug" value={slug} onChange={(e) => setSlug(e.target.value)} required className="min-h-11" />
        </AdminField>
        <AdminField label={t('catalog.fields.sortOrder')} htmlFor="domain-sort">
          <Input id="domain-sort" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="min-h-11" />
        </AdminField>
        <div className="sm:col-span-2">
          <AdminField label={t('catalog.fields.description')} htmlFor="domain-description">
            <Textarea id="domain-description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </AdminField>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" className="min-h-11" disabled={saving || !interestId}>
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
        <p className="text-small text-text-muted">{t('catalog.domains.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="border-border bg-surface rounded-[var(--radius-button)] border px-3 py-2 text-small">
              {item.name} <span className="text-text-muted">· {item.slug} · {interestName(item.interestId)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
