'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { createAdminOriginal } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';

type InterestOption = { id: string; name: string };

type OriginalCreateFormProps = {
  interests: InterestOption[];
};

/** E16-04 / E13-03: create an Original's metadata; the manuscript is attached on its page. */
export function OriginalCreateForm({ interests }: OriginalCreateFormProps) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [interestId, setInterestId] = useState(interests[0]?.id ?? '');
  const [priceIdr, setPriceIdr] = useState('0');
  const [description, setDescription] = useState('');
  const [sampleModuleCount, setSampleModuleCount] = useState('1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await createAdminOriginal({
      slug,
      title,
      authorName,
      interestId,
      priceIdr: Number(priceIdr),
      description: description.trim() ? description : null,
      sampleModuleCount: Number(sampleModuleCount),
    });
    if (result.ok) {
      router.push(`/admin/originals/${result.data.id}`);
      return;
    }
    setError(adminErrorKey(result.error));
    setSaving(false);
  }

  return (
    <form
      onSubmit={submit}
      className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4"
    >
      <h2 className="text-h3">{t('originals.createTitle')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="original-title">{t('originals.create.title')}</Label>
          <Input
            id="original-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            className="min-h-11"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="original-slug">{t('originals.create.slug')}</Label>
          <Input
            id="original-slug"
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            required
            className="min-h-11"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="original-author">{t('originals.create.authorName')}</Label>
          <Input
            id="original-author"
            value={authorName}
            onChange={(event) => setAuthorName(event.target.value)}
            required
            className="min-h-11"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="original-interest">{t('originals.create.interest')}</Label>
          <select
            id="original-interest"
            value={interestId}
            onChange={(event) => setInterestId(event.target.value)}
            required
            className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
          >
            {interests.map((interest) => (
              <option key={interest.id} value={interest.id}>
                {interest.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="original-price">{t('originals.create.priceIdr')}</Label>
          <Input
            id="original-price"
            type="number"
            min={0}
            value={priceIdr}
            onChange={(event) => setPriceIdr(event.target.value)}
            className="min-h-11"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="original-sample">{t('originals.create.sampleModuleCount')}</Label>
          <Input
            id="original-sample"
            type="number"
            min={0}
            max={50}
            value={sampleModuleCount}
            onChange={(event) => setSampleModuleCount(event.target.value)}
            className="min-h-11"
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="original-description">{t('originals.create.description')}</Label>
        <Textarea
          id="original-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
        />
      </div>
      {error ? (
        <p role="alert" className="text-danger text-small">
          {tErrors(adminErrorKey(error))}
        </p>
      ) : null}
      <Button type="submit" className="min-h-11 w-fit" disabled={saving || !interestId}>
        {saving ? t('originals.create.creating') : t('originals.create.submit')}
      </Button>
    </form>
  );
}
