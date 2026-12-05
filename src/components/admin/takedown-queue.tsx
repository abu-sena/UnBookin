'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { resolveTakedownRequest } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { formatDateTime } from './format';

export type TakedownItem = {
  id: string;
  reporterName: string;
  reporterEmail: string;
  workTitle: string;
  description: string;
  targetRef: string;
  status: string;
  createdAtIso: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function TakedownQueue({ items }: { items: TakedownItem[] }) {
  const t = useTranslations('admin');
  if (items.length === 0) {
    return <p className="text-small text-text-muted">{t('takedowns.empty')}</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <TakedownRow key={item.id} item={item} />
      ))}
    </ul>
  );
}

function TakedownRow({ item }: { item: TakedownItem }) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();

  const [mode, setMode] = useState<'take_down' | 'reject' | null>(null);
  const [unbookId, setUnbookId] = useState(UUID.test(item.targetRef) ? item.targetRef : '');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const pending = item.status === 'pending';

  async function confirm() {
    if (!mode || working) return;
    if (mode === 'take_down' && !unbookId.trim()) return;
    setWorking(true);
    setError(null);
    setMessage(null);
    const result = await resolveTakedownRequest({
      requestId: item.id,
      action: mode,
      ...(mode === 'take_down' ? { unbookId: unbookId.trim() } : {}),
    });
    if (result.ok) {
      setMessage(
        mode === 'take_down'
          ? t('takedowns.takenDownSuccess')
          : t('takedowns.rejectedSuccess'),
      );
      setMode(null);
      router.refresh();
    } else {
      setError(adminErrorKey(result.error));
    }
    setWorking(false);
  }

  const statusKey: 'pending' | 'resolved' | 'rejected' =
    item.status === 'resolved' || item.status === 'rejected' ? item.status : 'pending';

  return (
    <li className="border-border bg-surface flex flex-col gap-2 rounded-[var(--radius-card)] border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-small font-semibold">{item.workTitle}</h3>
        <span className="text-caption text-text-muted">{t(`takedowns.statusValues.${statusKey}`)}</span>
      </div>
      <dl className="grid gap-1 text-small sm:grid-cols-2">
        <div>
          <dt className="text-caption text-text-muted">{t('takedowns.reporter')}</dt>
          <dd>{item.reporterName}</dd>
        </div>
        <div>
          <dt className="text-caption text-text-muted">{t('takedowns.email')}</dt>
          <dd className="break-all">{item.reporterEmail}</dd>
        </div>
        <div>
          <dt className="text-caption text-text-muted">{t('takedowns.target')}</dt>
          <dd className="break-all">{item.targetRef}</dd>
        </div>
        <div>
          <dt className="text-caption text-text-muted">{t('takedowns.createdAt')}</dt>
          <dd>{formatDateTime(item.createdAtIso)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-caption text-text-muted">{t('takedowns.descriptionLabel')}</dt>
          <dd className="break-words">{item.description}</dd>
        </div>
      </dl>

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

      {pending ? (
        mode === null ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="destructive" className="min-h-11" onClick={() => setMode('take_down')}>
              {t('takedowns.takeDown')}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setMode('reject')}>
              {t('takedowns.reject')}
            </Button>
          </div>
        ) : (
          <div className="border-border bg-surface-2 flex flex-col gap-2 rounded-[var(--radius-button)] border p-3">
            <p className="text-small font-medium">
              {mode === 'take_down'
                ? t('takedowns.takeDownConfirmTitle')
                : t('takedowns.rejectConfirmTitle')}
            </p>
            <p className="text-caption text-text-muted">
              {mode === 'take_down'
                ? t('takedowns.takeDownConfirmDescription')
                : t('takedowns.rejectConfirmDescription')}
            </p>
            {mode === 'take_down' ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`unbook-${item.id}`} className="text-small">
                  {t('takedowns.unbookLabel')}
                </label>
                <Input
                  id={`unbook-${item.id}`}
                  value={unbookId}
                  onChange={(event) => setUnbookId(event.target.value)}
                  placeholder={t('takedowns.unbookHint')}
                  className="min-h-11"
                />
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={mode === 'take_down' ? 'destructive' : 'default'}
                className="min-h-11"
                disabled={working || (mode === 'take_down' && !unbookId.trim())}
                onClick={() => void confirm()}
              >
                {working
                  ? t('takedowns.working')
                  : mode === 'take_down'
                    ? t('takedowns.takeDownConfirmAction')
                    : t('takedowns.rejectConfirmAction')}
              </Button>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setMode(null)}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        )
      ) : null}
    </li>
  );
}
