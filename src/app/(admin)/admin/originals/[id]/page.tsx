import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronLeftIcon } from 'lucide-react';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { interests, modules, originals, sources, unbooks } from '@/db/schema';
import { PageHeader } from '@/components/ui-kit/page-header';
import { OriginalMetadataForm } from '@/components/admin/original-metadata-form';
import { AttachManuscriptForm } from '@/components/admin/attach-manuscript-form';
import { OriginalPublish } from '@/components/admin/original-publish';
import { ModuleEditor } from '@/components/admin/module-editor';
import { requireAdmin } from '@/lib/auth/session';

type OriginalDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminOriginalDetailPage({ params }: OriginalDetailPageProps) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [t, actor] = await Promise.all([getTranslations('admin'), requireAdmin('/admin/originals')]);

  const [original] = await db
    .select({
      id: originals.id,
      slug: originals.slug,
      title: originals.title,
      authorName: originals.authorName,
      interestId: originals.interestId,
      priceIdr: originals.priceIdr,
      description: originals.description,
      sampleModuleCount: originals.sampleModuleCount,
      isPublished: originals.isPublished,
      unbookId: originals.unbookId,
      unbookStatus: unbooks.status,
      takenDownAt: unbooks.takenDownAt,
    })
    .from(originals)
    .leftJoin(unbooks, eq(unbooks.id, originals.unbookId))
    .where(eq(originals.id, id))
    .limit(1);
  if (!original) notFound();

  const [interestRows, moduleRows, sourceRows] = await Promise.all([
    db.select().from(interests).orderBy(asc(interests.sortOrder), asc(interests.name)),
    original.unbookId
      ? db
          .select({
            id: modules.id,
            title: modules.title,
            sortOrder: modules.sortOrder,
            content: modules.content,
          })
          .from(modules)
          .where(eq(modules.unbookId, original.unbookId))
          .orderBy(asc(modules.sortOrder))
      : Promise.resolve([]),
    db
      .select({ id: sources.id, title: sources.title, status: unbooks.status })
      .from(sources)
      .innerJoin(unbooks, eq(unbooks.sourceId, sources.id))
      .where(and(eq(sources.userId, actor.id), eq(unbooks.userId, actor.id)))
      .orderBy(asc(sources.title)),
  ]);

  const seen = new Set<string>();
  const sourceOptions = sourceRows
    .filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    })
    .map((row) => ({ id: row.id, title: row.title, status: row.status }));

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/originals"
        className="text-small text-text-muted hover:text-text inline-flex min-h-11 w-fit items-center gap-1"
      >
        <ChevronLeftIcon className="size-4" aria-hidden="true" />
        {t('originals.detail.back')}
      </Link>
      <PageHeader title={original.title} description={original.slug} />

      <OriginalPublish
        originalId={original.id}
        published={original.isPublished}
        unbookStatus={original.unbookStatus}
        takenDown={original.takenDownAt !== null}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <OriginalMetadataForm
          original={{
            id: original.id,
            slug: original.slug,
            title: original.title,
            authorName: original.authorName,
            interestId: original.interestId,
            priceIdr: original.priceIdr,
            description: original.description,
            sampleModuleCount: original.sampleModuleCount,
          }}
          interests={interestRows.map((row) => ({ id: row.id, name: row.name }))}
        />
        <AttachManuscriptForm originalId={original.id} sources={sourceOptions} />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-h3">{t('originals.detail.modulesTitle')}</h2>
        {moduleRows.length === 0 ? (
          <p className="text-small text-text-muted">{t('originals.detail.modulesEmpty')}</p>
        ) : (
          moduleRows.map((module) => (
            <div
              key={module.id}
              className="border-border bg-surface rounded-[var(--radius-card)] border p-4"
            >
              <ModuleEditor moduleId={module.id} title={module.title} content={module.content} />
            </div>
          ))
        )}
      </section>
    </div>
  );
}
