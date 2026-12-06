'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ModuleContent } from '@/lib/engine/module-content';
import { saveOriginalModule } from '@/lib/admin/actions';
import { adminErrorKey } from './errors';

type Content = ModuleContent;

const blank: Content = {
  bigIdea: '',
  whyItMatters: '',
  layers: {
    eli5: '',
    practitioner: [],
    expert: { assumptions: [], evidence: [], critiques: [], compareWith: [] },
  },
  conceptMap: { nodes: [], edges: [] },
  application: {
    caseStudy: { title: '', situation: '', howToApply: [] },
    tools: [],
    actionThisWeek: { title: '', steps: [], doneWhen: '' },
    commonMistakes: [],
  },
  estimatedMinutes: 5,
};

const toText = (items: string[]): string => items.join('\n');
const toLines = (value: string): string[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations('admin');
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p role="alert" className="text-danger text-small">
          {t('originals.moduleEditor.invalidField')}
        </p>
      ) : null}
    </div>
  );
}

type ModuleEditorProps = {
  moduleId: string;
  title: string;
  content: Content | null;
};

/**
 * E13-03: form-based module editor validating against the shared `ModuleContent`
 * schema. Complex structures stay editable through the "Lanjutan" JSON fallback.
 */
export function ModuleEditor({ moduleId, title, content }: ModuleEditorProps) {
  const t = useTranslations('admin');
  const tErrors = useTranslations('adminErrors');
  const router = useRouter();
  const base = content ?? blank;

  const [form, setForm] = useState({
    bigIdea: base.bigIdea,
    whyItMatters: base.whyItMatters,
    estimatedMinutes: String(base.estimatedMinutes),
    eli5: base.layers.eli5,
    assumptions: toText(base.layers.expert.assumptions),
    evidence: toText(base.layers.expert.evidence),
    critiques: toText(base.layers.expert.critiques),
    compareWith: toText(base.layers.expert.compareWith),
    caseTitle: base.application.caseStudy.title,
    caseSituation: base.application.caseStudy.situation,
    howToApply: toText(base.application.caseStudy.howToApply),
    actionTitle: base.application.actionThisWeek.title,
    actionSteps: toText(base.application.actionThisWeek.steps),
    doneWhen: base.application.actionThisWeek.doneWhen,
    commonMistakes: toText(base.application.commonMistakes),
    keyQuoteText: base.keyQuote?.text ?? '',
    keyQuotePage: base.keyQuote ? String(base.keyQuote.page) : '1',
  });
  const [advanced, setAdvanced] = useState(JSON.stringify(base, null, 2));
  const [advancedDirty, setAdvancedDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, true>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  function hasError(key: string): boolean {
    return Object.keys(fieldErrors).some((path) => path === key || path.startsWith(`${key}.`));
  }

  function build(): unknown {
    if (advancedDirty) return JSON.parse(advanced);
    const quote = form.keyQuoteText.trim()
      ? { text: form.keyQuoteText, page: Number(form.keyQuotePage) }
      : undefined;
    return {
      ...base,
      bigIdea: form.bigIdea,
      whyItMatters: form.whyItMatters,
      estimatedMinutes: Number(form.estimatedMinutes),
      keyQuote: quote,
      layers: {
        ...base.layers,
        eli5: form.eli5,
        expert: {
          assumptions: toLines(form.assumptions),
          evidence: toLines(form.evidence),
          critiques: toLines(form.critiques),
          compareWith: toLines(form.compareWith),
        },
      },
      application: {
        ...base.application,
        caseStudy: {
          ...base.application.caseStudy,
          title: form.caseTitle,
          situation: form.caseSituation,
          howToApply: toLines(form.howToApply),
        },
        actionThisWeek: {
          title: form.actionTitle,
          steps: toLines(form.actionSteps).slice(0, 4),
          doneWhen: form.doneWhen,
        },
        commonMistakes: toLines(form.commonMistakes).slice(0, 5),
      },
    };
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setGeneralError(null);
    setSaved(false);

    let candidate: unknown;
    try {
      candidate = build();
    } catch {
      setFieldErrors({ __advanced: true });
      setGeneralError(t('originals.moduleEditor.invalidJson'));
      return;
    }
    const parsed = ModuleContent.safeParse(candidate);
    if (!parsed.success) {
      const map: Record<string, true> = {};
      for (const issue of parsed.error.issues) map[issue.path.join('.')] = true;
      setFieldErrors(map);
      setGeneralError(t('originals.moduleEditor.invalidField'));
      return;
    }
    setFieldErrors({});
    setSaving(true);
    const result = await saveOriginalModule({ moduleId, content: parsed.data });
    if (result.ok) {
      setSaved(true);
      router.refresh();
    } else {
      setGeneralError(tErrors(adminErrorKey(result.error)));
    }
    setSaving(false);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-h3">{t('originals.moduleEditor.title')}</h2>
        <span className="text-caption text-text-muted">{title}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t('originals.moduleEditor.bigIdea')}
          htmlFor={`bigIdea-${moduleId}`}
          error={hasError('bigIdea')}
        >
          <Input
            id={`bigIdea-${moduleId}`}
            value={form.bigIdea}
            onChange={(event) => set('bigIdea', event.target.value)}
            className="min-h-11"
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.estimatedMinutes')}
          htmlFor={`minutes-${moduleId}`}
          error={hasError('estimatedMinutes')}
        >
          <Input
            id={`minutes-${moduleId}`}
            type="number"
            min={3}
            max={25}
            value={form.estimatedMinutes}
            onChange={(event) => set('estimatedMinutes', event.target.value)}
            className="min-h-11"
          />
        </Field>
      </div>

      <Field
        label={t('originals.moduleEditor.whyItMatters')}
        htmlFor={`why-${moduleId}`}
        error={hasError('whyItMatters')}
      >
        <Textarea
          id={`why-${moduleId}`}
          rows={2}
          value={form.whyItMatters}
          onChange={(event) => set('whyItMatters', event.target.value)}
        />
      </Field>

      <Field
        label={t('originals.moduleEditor.eli5')}
        htmlFor={`eli5-${moduleId}`}
        error={hasError('layers.eli5')}
      >
        <Textarea
          id={`eli5-${moduleId}`}
          rows={3}
          value={form.eli5}
          onChange={(event) => set('eli5', event.target.value)}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t('originals.moduleEditor.expertAssumptions')}
          htmlFor={`assumptions-${moduleId}`}
          error={hasError('layers.expert.assumptions')}
        >
          <Textarea
            id={`assumptions-${moduleId}`}
            rows={3}
            value={form.assumptions}
            onChange={(event) => set('assumptions', event.target.value)}
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.expertEvidence')}
          htmlFor={`evidence-${moduleId}`}
          error={hasError('layers.expert.evidence')}
        >
          <Textarea
            id={`evidence-${moduleId}`}
            rows={3}
            value={form.evidence}
            onChange={(event) => set('evidence', event.target.value)}
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.expertCritiques')}
          htmlFor={`critiques-${moduleId}`}
          error={hasError('layers.expert.critiques')}
        >
          <Textarea
            id={`critiques-${moduleId}`}
            rows={3}
            value={form.critiques}
            onChange={(event) => set('critiques', event.target.value)}
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.expertCompareWith')}
          htmlFor={`compare-${moduleId}`}
          error={hasError('layers.expert.compareWith')}
        >
          <Textarea
            id={`compare-${moduleId}`}
            rows={3}
            value={form.compareWith}
            onChange={(event) => set('compareWith', event.target.value)}
          />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t('originals.moduleEditor.caseStudyTitle')}
          htmlFor={`caseTitle-${moduleId}`}
          error={hasError('application.caseStudy.title')}
        >
          <Input
            id={`caseTitle-${moduleId}`}
            value={form.caseTitle}
            onChange={(event) => set('caseTitle', event.target.value)}
            className="min-h-11"
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.actionTitle')}
          htmlFor={`actionTitle-${moduleId}`}
          error={hasError('application.actionThisWeek.title')}
        >
          <Input
            id={`actionTitle-${moduleId}`}
            value={form.actionTitle}
            onChange={(event) => set('actionTitle', event.target.value)}
            className="min-h-11"
          />
        </Field>
      </div>

      <Field
        label={t('originals.moduleEditor.caseStudySituation')}
        htmlFor={`caseSituation-${moduleId}`}
        error={hasError('application.caseStudy.situation')}
      >
        <Textarea
          id={`caseSituation-${moduleId}`}
          rows={2}
          value={form.caseSituation}
          onChange={(event) => set('caseSituation', event.target.value)}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t('originals.moduleEditor.howToApply')}
          htmlFor={`apply-${moduleId}`}
          error={hasError('application.caseStudy.howToApply')}
        >
          <Textarea
            id={`apply-${moduleId}`}
            rows={3}
            value={form.howToApply}
            onChange={(event) => set('howToApply', event.target.value)}
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.actionSteps')}
          htmlFor={`steps-${moduleId}`}
          error={hasError('application.actionThisWeek.steps')}
        >
          <Textarea
            id={`steps-${moduleId}`}
            rows={3}
            value={form.actionSteps}
            onChange={(event) => set('actionSteps', event.target.value)}
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.doneWhen')}
          htmlFor={`done-${moduleId}`}
          error={hasError('application.actionThisWeek.doneWhen')}
        >
          <Input
            id={`done-${moduleId}`}
            value={form.doneWhen}
            onChange={(event) => set('doneWhen', event.target.value)}
            className="min-h-11"
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.commonMistakes')}
          htmlFor={`mistakes-${moduleId}`}
          error={hasError('application.commonMistakes')}
        >
          <Textarea
            id={`mistakes-${moduleId}`}
            rows={3}
            value={form.commonMistakes}
            onChange={(event) => set('commonMistakes', event.target.value)}
          />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t('originals.moduleEditor.keyQuoteText')}
          htmlFor={`quote-${moduleId}`}
          error={hasError('keyQuote.text')}
        >
          <Input
            id={`quote-${moduleId}`}
            value={form.keyQuoteText}
            onChange={(event) => set('keyQuoteText', event.target.value)}
            className="min-h-11"
          />
        </Field>
        <Field
          label={t('originals.moduleEditor.keyQuotePage')}
          htmlFor={`quotePage-${moduleId}`}
          error={hasError('keyQuote.page')}
        >
          <Input
            id={`quotePage-${moduleId}`}
            type="number"
            min={1}
            value={form.keyQuotePage}
            onChange={(event) => set('keyQuotePage', event.target.value)}
            className="min-h-11"
          />
        </Field>
      </div>

      <details className="border-border bg-surface-2 rounded-[var(--radius-card)] border p-3">
        <summary className="text-small cursor-pointer font-medium">
          {t('originals.moduleEditor.advanced')}
        </summary>
        <p className="text-caption text-text-muted mt-1">
          {t('originals.moduleEditor.advancedDescription')}
        </p>
        <Label htmlFor={`advanced-${moduleId}`} className="mt-2">
          {t('originals.moduleEditor.advancedJson')}
        </Label>
        <Textarea
          id={`advanced-${moduleId}`}
          rows={10}
          value={advanced}
          onChange={(event) => {
            setAdvanced(event.target.value);
            setAdvancedDirty(true);
            setSaved(false);
          }}
          className="text-caption mt-1 font-mono"
        />
        {hasError('__advanced') ? (
          <p role="alert" className="text-danger text-small mt-1">
            {t('originals.moduleEditor.invalidJson')}
          </p>
        ) : null}
      </details>

      {generalError ? (
        <p role="alert" className="text-danger text-small">
          {generalError}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="text-success text-small">
          {t('originals.moduleEditor.success')}
        </p>
      ) : null}

      <Button type="submit" className="min-h-11 w-fit" disabled={saving}>
        {saving ? t('originals.moduleEditor.saving') : t('originals.moduleEditor.save')}
      </Button>
    </form>
  );
}
