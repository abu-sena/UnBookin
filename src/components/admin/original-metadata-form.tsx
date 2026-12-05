'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { saveOriginalMetadata } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';

type InterestOption = { id: string; name: string };

export type OriginalMetadata = {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  interestId: string;
  priceIdr: number;
  description: string | null;
  sampleModuleCount: number;
};

/** E13-03: edit an Original's metadata. The slug stays unique (server rejects duplicates). */
export function OriginalMetadataForm({
  original,
  interests,
}: {
  original: OriginalMetadata;
  interests: InterestOption[];
}) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [form, setForm] = useState({
    slug: original.slug,
    title: original.title,
    authorName: original.authorName,
    interestId: original.interestId,
    priceIdr: String(original.priceIdr),
    description: original.description ?? '',
    sampleModuleCount: String(original.sampleModuleCount),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await saveOriginalMetadata({
      id: original.id,
      slug: form.slug,
      title: form.title,
      authorName: form.authorName,
      interestId: form.interestId,
      priceIdr: Number(form.priceIdr),
      description: form.description.trim() ? form.description : null,
      sampleModuleCount: Number(form.sampleModuleCount),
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
      <h2 className="text-h3">{t('originals.detail.metadataTitle')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('originals.create.title')} htmlFor="edit-original-title">
          <Input
            id="edit-original-title"
            value={form.title}
            onChange={(event) => update('title', event.target.value)}
            required
            className="min-h-11"
          />
        </Field>
        <Field label={t('originals.create.slug')} htmlFor="edit-original-slug">
          <Input
            id="edit-original-slug"
            value={form.slug}
            onChange={(event) => update('slug', event.target.value)}
            required
            className="min-h-11"
          />
        </Field>
        <Field label={t('originals.create.authorName')} htmlFor="edit-original-author">
          <Input
            id="edit-original-author"
            value={form.authorName}
            onChange={(event) => update('authorName', event.target.value)}
            required
            className="min-h-11"
          />
        </Field>
        <Field label={t('originals.create.interest')} htmlFor="edit-original-interest">
          <select
            id="edit-original-interest"
            value={form.interestId}
            onChange={(event) => update('interestId', event.target.value)}
            className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
          >
            {interests.map((interest) => (
              <option key={interest.id} value={interest.id}>
                {interest.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('originals.create.priceIdr')} htmlFor="edit-original-price">
          <Input
            id="edit-original-price"
            type="number"
            min={0}
            value={form.priceIdr}
            onChange={(event) => update('priceIdr', event.target.value)}
            className="min-h-11"
          />
        </Field>
        <Field label={t('originals.create.sampleModuleCount')} htmlFor="edit-original-sample">
          <Input
            id="edit-original-sample"
            type="number"
            min={0}
            max={50}
            value={form.sampleModuleCount}
            onChange={(event) => update('sampleModuleCount', event.target.value)}
            className="min-h-11"
          />
        </Field>
      </div>
      <Field label={t('originals.create.description')} htmlFor="edit-original-description">
        <Textarea
          id="edit-original-description"
          value={form.description}
          onChange={(event) => update('description', event.target.value)}
          rows={3}
        />
      </Field>
      {error ? (
        <p role="alert" className="text-danger text-small">
          {tErrors(adminErrorKey(error))}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="text-success text-small">
          {t('common.success')}
        </p>
      ) : null}
      <Button type="submit" className="min-h-11 w-fit" disabled={saving}>
        {saving ? t('originals.detail.savingMetadata') : t('originals.detail.saveMetadata')}
      </Button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
