import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronLeftIcon } from 'lucide-react';
import { getSnapClientConfig } from '@/components/billing/server-config';
import { formatOriginalPrice } from '@/components/originals/format';
import {
  OriginalDetailActions,
  type OriginalAccessState,
} from '@/components/originals/original-detail-actions';
import { OriginalLockedActions } from '@/components/originals/original-locked-actions';
import { OriginalModuleRow } from '@/components/originals/original-module-row';
import { buildOriginalJsonLd, buildOriginalMetadata } from '@/components/originals/original-metadata';
import { Button } from '@/components/ui/button';
import { getCurrentUser } from '@/lib/auth/session';
import { getDisplayedPlans } from '@/lib/billing/pricing';
import { getOriginalAccess } from '@/lib/originals/access';
import { loadOriginalUnbookId, loadPublishedOriginal } from './original-data';

type OriginalDetailPageProps = {
  // Next.js 16: `params` and `searchParams` are async.
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ order?: string | string[] }>;
};

function coverInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ? (Array.from(words[0])[0] ?? '') : '';
  const second = words[1] ? (Array.from(words[1])[0] ?? '') : '';
  return `${first}${second}`.toLocaleUpperCase('id-ID') || '?';
}

export async function generateMetadata({ params }: OriginalDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [t, original] = await Promise.all([
    getTranslations('originals.catalog'),
    loadPublishedOriginal(slug),
  ]);
  if (!original) return { title: t('metaTitle') };
  const detailText = await getTranslations('originals.detail');
  return buildOriginalMetadata({
    title: detailText('metaTitle', { title: original.title }),
    description:
      original.description ??
      detailText('metaDescription', {
        title: original.title,
        author: original.authorName,
        moduleCount: original.modules.length,
      }),
    coverUrl: original.coverUrl,
    path: `/originals/${original.slug}`,
  });
}

/** E13-01/E13-02: public detail page with the access-aware primary action. */
export default async function OriginalDetailPage({
  params,
  searchParams,
}: OriginalDetailPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const original = await loadPublishedOriginal(slug);
  if (!original) notFound();

  const orderId =
    typeof query.order === 'string' && query.order.length <= 50 ? query.order : null;
  if (orderId) redirect(`/settings/langganan?order=${encodeURIComponent(orderId)}`);

  const [t, tCatalog, user, unbookId] = await Promise.all([
    getTranslations('originals.detail'),
    getTranslations('originals.catalog'),
    getCurrentUser(),
    loadOriginalUnbookId(original.id),
  ]);

  const access = user
    ? await getOriginalAccess({ userId: user.id, role: user.role }, original.id)
    : null;
  const state: OriginalAccessState = !user
    ? 'signedOut'
    : access?.reason === 'plan'
      ? 'plan'
      : access?.reason === 'purchase'
        ? 'purchase'
        : 'sample';
  const openModuleCount = access?.full
    ? Infinity
    : (access?.openModuleCount ?? original.sampleModuleCount);
  const plans = state === 'sample' ? await getDisplayedPlans('A') : [];
  const config = getSnapClientConfig();
  const returnPath = `/originals/${original.slug}`;
  const signInHref = `/masuk?callbackUrl=${encodeURIComponent(returnPath)}`;
  const price = formatOriginalPrice(original.priceIdr, tCatalog('includedInPro'));
  const totalMinutes = original.modules.reduce(
    (sum, module) => sum + (module.estimatedMinutes ?? 0),
    0,
  );
  const jsonLd = buildOriginalJsonLd({
    title: original.title,
    authorName: original.authorName,
    description: original.description,
    priceIdr: original.priceIdr,
    sampleUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ''}${returnPath}`,
  });

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <Link
        href="/originals"
        className="text-small text-text-muted hover:text-text inline-flex min-h-11 w-fit items-center gap-1"
      >
        <ChevronLeftIcon className="size-4" aria-hidden="true" />
        {t('back')}
      </Link>

      <header className="flex gap-4">
        <div
          aria-hidden="true"
          className="bg-primary-soft text-primary flex h-32 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-input)] px-2 text-center"
        >
          {original.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- covers live on the public storage host.
            <img src={original.coverUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="text-h2 tracking-wide break-words">{coverInitials(original.title)}</span>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-h1 [overflow-wrap:anywhere] break-words">{original.title}</h1>
          <p className="text-small text-text-muted [overflow-wrap:anywhere] break-words">
            {tCatalog('author', { name: original.authorName })}
          </p>
          <div className="text-caption text-text-muted flex flex-wrap gap-x-2 gap-y-1">
            <span>{original.interest.name}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {tCatalog('moduleCount', { count: original.modules.length })}
            </span>
            {totalMinutes > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{tCatalog('minutes', { minutes: totalMinutes })}</span>
              </>
            ) : null}
          </div>
          <span className="text-h3 tabular-nums">{price}</span>
        </div>
      </header>

      {original.description ? (
        <p className="text-reading text-text-muted [overflow-wrap:anywhere] break-words">
          {original.description}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-h2">{t('modulesTitle')}</h2>
        {original.modules.length === 0 ? (
          <p className="text-small text-text-muted">{t('modulesEmpty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {original.modules.map((module, index) => {
              const accessible = index < openModuleCount;
              const href =
                accessible && unbookId
                  ? `/unbook/${unbookId}/module/${module.moduleId}`
                  : null;
              const lockedAction = accessible ? null : state === 'signedOut' ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={signInHref}>{t('actions.signIn')}</Link>
                </Button>
              ) : (
                <OriginalLockedActions
                  originalId={original.id}
                  priceIdr={original.priceIdr}
                  clientKey={config.clientKey}
                  snapUrl={config.snapUrl}
                  returnPath={returnPath}
                  plans={plans}
                />
              );
              return (
                <OriginalModuleRow
                  key={module.moduleId}
                  index={index}
                  module={module}
                  href={href}
                  accessible={accessible}
                  lockedAction={lockedAction}
                />
              );
            })}
          </ul>
        )}
      </section>

      <section className="border-border mt-auto flex flex-col gap-2 border-t pt-4">
        <OriginalDetailActions
          state={state}
          originalId={original.id}
          unbookId={unbookId ?? ''}
          priceIdr={original.priceIdr}
          clientKey={config.clientKey}
          snapUrl={config.snapUrl}
          plans={plans}
          canStart={Boolean(unbookId)}
          returnPath={returnPath}
        />
      </section>
    </div>
  );
}
