'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { setByokModelPref } from '@/lib/byok/actions';
import type { ByokModelCategory, ByokModelOptions } from '@/lib/byok/model-prefs';

type ByokModelPickerProps = {
  /** True only for the BYOK plans (E12 AC5). */
  isByokPlan: boolean;
  /** Models are selectable only once a key is connected. */
  hasKey: boolean;
  initialOptions: ByokModelOptions;
  /** `/dev/ui` only: changes stay local and never call the server action. */
  demo?: boolean;
  idPrefix?: string;
};

/** E12 AC5: pick a model per category, or fall back to "Bawaan Unbookin" (null). */
export function ByokModelPicker({
  isByokPlan,
  hasKey,
  initialOptions,
  demo = false,
  idPrefix = 'byok-model',
}: ByokModelPickerProps) {
  const t = useTranslations('byokSettings.models');
  const [selected, setSelected] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      initialOptions.categories.map((category) => [category.category, category.selectedId ?? '']),
    ),
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  if (!isByokPlan) {
    return (
      <section className="border-border bg-surface-2 rounded-[var(--radius-card)] border p-4">
        <p className="text-small text-text-muted">{t('notByokPlan')}</p>
      </section>
    );
  }

  if (!hasKey) {
    return (
      <section className="border-border bg-surface-2 rounded-[var(--radius-card)] border p-4">
        <h2 className="text-h3">{t('title')}</h2>
        <p className="text-small text-text-muted mt-1">{t('connectKey')}</p>
      </section>
    );
  }

  async function change(category: ByokModelCategory, value: string) {
    const previous = selected[category] ?? '';
    setSelected((current) => ({ ...current, [category]: value }));
    setFailed(false);
    if (demo) return;

    setBusy(category);
    const result = await setByokModelPref({
      category,
      byokModelId: value === '' ? null : value,
    });
    if (!result.ok) {
      setSelected((current) => ({ ...current, [category]: previous }));
      setFailed(true);
    }
    setBusy(null);
  }

  return (
    <section className="border-border bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-4">
      <div>
        <h2 className="text-h3">{t('title')}</h2>
        <p className="text-small text-text-muted">{t('description')}</p>
      </div>

      {initialOptions.categories.map((category) => (
        <div key={category.category} className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-${category.category}`}>
            {t(`category.${category.category}`)}
          </Label>
          {category.models.length === 0 ? (
            <p className="text-small text-text-muted">{t('empty')}</p>
          ) : (
            <select
              id={`${idPrefix}-${category.category}`}
              value={selected[category.category] ?? ''}
              disabled={busy === category.category}
              onChange={(event) => void change(category.category, event.target.value)}
              className="border-border bg-surface text-small min-h-11 w-full rounded-[var(--radius-input)] border px-3"
            >
              <option value="">{t('defaultOption')}</option>
              {category.models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </select>
          )}
        </div>
      ))}

      {failed ? (
        <p role="alert" className="text-danger text-small">
          {t('saveError')}
        </p>
      ) : null}
    </section>
  );
}
