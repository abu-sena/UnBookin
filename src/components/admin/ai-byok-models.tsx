'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { editByokModel, removeByokModel } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';
import { AiByokForm } from './ai-byok-form';
import type { ByokModelItem } from './ai-config-types';

const CATEGORIES = ['module_writing', 'mentor'] as const;

export function AiByokModels({ items }: { items: ByokModelItem[] }) {
  const t = useTranslations('admin');
  return (
    <div className="flex flex-col gap-4">
      <AiByokForm />
      {items.length === 0 ? (
        <p className="text-small text-text-muted">{t('ai.byok.empty')}</p>
      ) : (
        CATEGORIES.map((category) => {
          const rows = items.filter((item) => item.category === category);
          if (rows.length === 0) return null;
          return (
            <div key={category} className="flex flex-col gap-2">
              <h3 className="text-small font-semibold">{t(`ai.byok.categoryOptions.${category}`)}</h3>
              <ul className="flex flex-col gap-2">
                {rows.map((item) => (
                  <ByokRow key={item.id} item={item} />
                ))}
              </ul>
            </div>
          );
        })
      )}
    </div>
  );
}

function ByokRow({ item }: { item: ByokModelItem }) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function update(changes: { isActive?: boolean; sortOrder?: number }) {
    if (working) return;
    setWorking(true);
    setError(null);
    const result = await editByokModel({ id: item.id, ...changes });
    if (result.ok) router.refresh();
    else setError(adminErrorKey(result.error));
    setWorking(false);
  }

  async function remove() {
    if (working) return;
    setWorking(true);
    setError(null);
    const result = await removeByokModel({ id: item.id });
    if (result.ok) router.refresh();
    else setError(adminErrorKey(result.error));
    setWorking(false);
    setConfirming(false);
  }

  return (
    <li className="border-border bg-surface flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-button)] border px-3 py-2">
      <div className="text-small min-w-0">
        <span className="font-medium">{item.label}</span>{' '}
        <span className="text-text-muted break-all">· {item.model}</span>
        {!item.isActive ? (
          <span className="text-caption text-text-muted"> · {t('common.inactive')}</span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={working} onClick={() => void update({ sortOrder: Math.max(0, item.sortOrder - 1) })}>
          {t('common.up')}
        </Button>
        <Button size="sm" variant="outline" disabled={working} onClick={() => void update({ sortOrder: item.sortOrder + 1 })}>
          {t('common.down')}
        </Button>
        <Button size="sm" variant="outline" disabled={working} onClick={() => void update({ isActive: !item.isActive })}>
          {item.isActive ? t('common.inactive') : t('common.active')}
        </Button>
        {confirming ? (
          <>
            <Button size="sm" variant="destructive" disabled={working} onClick={() => void remove()}>
              {t('ai.byok.deleteConfirmAction')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </Button>
          </>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
            {t('ai.byok.delete')}
          </Button>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-danger text-small w-full">
          {tErrors(adminErrorKey(error))}
        </p>
      ) : null}
    </li>
  );
}
