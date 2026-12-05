'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { attachOriginalManuscript } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';

export type AttachSourceOption = {
  id: string;
  title: string;
  status: string;
};

/**
 * E13-03: the admin uploads a source like a user (the existing source flow),
 * then picks it here to hand it to the normal generation pipeline.
 */
export function AttachManuscriptForm({
  originalId,
  sources,
}: {
  originalId: string;
  sources: AttachSourceOption[];
}) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [sourceId, setSourceId] = useState(sources[0]?.id ?? '');
  const [attaching, setAttaching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (attaching || !sourceId) return;
    setAttaching(true);
    setError(null);
    setMessage(null);
    const result = await attachOriginalManuscript({ originalId, sourceId });
    if (result.ok) {
      setMessage(t('originals.detail.attachSuccess'));
      router.refresh();
    } else {
      setError(adminErrorKey(result.error));
    }
    setAttaching(false);
  }

  if (sources.length === 0) {
    return (
      <section className="border-border bg-surface flex flex-col gap-2 rounded-[var(--radius-card)] border p-4">
        <h2 className="text-h3">{t('originals.detail.attachTitle')}</h2>
        <p className="text-small text-text-muted">{t('originals.detail.noSources')}</p>
      </section>
    );
  }

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-4">
      <div>
        <h2 className="text-h3">{t('originals.detail.attachTitle')}</h2>
        <p className="text-small text-text-muted">{t('originals.detail.attachDescription')}</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="attach-source">{t('originals.detail.sourceLabel')}</Label>
          <select
            id="attach-source"
            value={sourceId}
            onChange={(event) => setSourceId(event.target.value)}
            className="border-border bg-background min-h-11 rounded-[var(--radius-button)] border px-3"
          >
            {sources.map((source) => (
              <option key={source.id} value={source.id}>
                {source.title} · {source.status}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" className="min-h-11" disabled={attaching || !sourceId}>
          {attaching ? t('originals.detail.attaching') : t('originals.detail.attachSubmit')}
        </Button>
      </form>
      {error ? (
        <p role="alert" className="text-danger text-small">
          {tErrors(adminErrorKey(error))}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="text-success text-small">
          {message}
        </p>
      ) : null}
    </section>
  );
}
