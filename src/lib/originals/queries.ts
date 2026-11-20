import 'server-only';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { interests, modules, originals } from '@/db/schema';

/**
 * Public catalog read model (E13-01). No session is needed: only published
 * Originals are returned, and module bodies are never selected here.
 */

export type OriginalCatalogItem = {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  coverUrl: string | null;
  interest: { slug: string; name: string };
  moduleCount: number;
  estimatedMinutes: number | null;
  priceIdr: number;
};

export type OriginalModuleSummary = {
  moduleId: string;
  title: string;
  summary: string | null;
  estimatedMinutes: number | null;
  isSample: boolean;
};

export type OriginalDetail = {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  description: string | null;
  coverUrl: string | null;
  priceIdr: number;
  sampleModuleCount: number;
  interest: { slug: string; name: string };
  modules: OriginalModuleSummary[];
};

export type CatalogDatabase = Pick<typeof db, 'select'>;

const listInputSchema = z.strictObject({ interest: z.string().trim().min(1).max(120).optional() });

/**
 * A cover is only public when the deployment exposes a public storage base URL;
 * the private source bucket is never used for covers.
 */
export function resolveOriginalCoverUrl(coverKey: string | null): string | null {
  if (!coverKey) return null;
  const base = process.env.S3_PUBLIC_URL?.trim();
  if (!base) return null;
  return `${base.replace(/\/+$/, '')}/${coverKey.replace(/^\/+/, '')}`;
}

type ModuleStats = { moduleCount: number; estimatedMinutes: number | null };

async function loadModuleStats(
  database: CatalogDatabase,
  unbookIds: string[],
): Promise<Map<string, ModuleStats>> {
  const stats = new Map<string, ModuleStats>();
  if (unbookIds.length === 0) return stats;

  const rows = await database
    .select({
      unbookId: modules.unbookId,
      moduleCount: count(),
      estimatedMinutes: sql<number | null>`sum(${modules.estimatedMinutes})`,
    })
    .from(modules)
    .where(inArray(modules.unbookId, unbookIds))
    .groupBy(modules.unbookId);

  for (const row of rows) {
    const total = row.estimatedMinutes === null ? null : Number(row.estimatedMinutes);
    stats.set(row.unbookId, {
      moduleCount: Number(row.moduleCount),
      estimatedMinutes: total,
    });
  }
  return stats;
}

/** E13-01: published Originals, optionally filtered by interest slug. */
export async function listPublishedOriginals(
  input: z.input<typeof listInputSchema> = {},
  database: CatalogDatabase = db,
): Promise<OriginalCatalogItem[]> {
  const parsed = listInputSchema.safeParse(input);
  if (!parsed.success) return [];
  const interestSlug = parsed.data.interest;

  const rows = await database
    .select({
      id: originals.id,
      slug: originals.slug,
      title: originals.title,
      authorName: originals.authorName,
      coverKey: originals.coverKey,
      priceIdr: originals.priceIdr,
      unbookId: originals.unbookId,
      interestSlug: interests.slug,
      interestName: interests.name,
    })
    .from(originals)
    .innerJoin(interests, eq(interests.id, originals.interestId))
    .where(
      interestSlug
        ? and(eq(originals.isPublished, true), eq(interests.slug, interestSlug))
        : eq(originals.isPublished, true),
    )
    .orderBy(asc(originals.title), asc(originals.id));

  const unbookIds = rows
    .map((row) => row.unbookId)
    .filter((id): id is string => typeof id === 'string');
  const stats = await loadModuleStats(database, unbookIds);

  return rows.map((row) => {
    const moduleStats = row.unbookId ? stats.get(row.unbookId) : undefined;
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      authorName: row.authorName,
      coverUrl: resolveOriginalCoverUrl(row.coverKey),
      interest: { slug: row.interestSlug, name: row.interestName },
      moduleCount: moduleStats?.moduleCount ?? 0,
      estimatedMinutes: moduleStats?.estimatedMinutes ?? null,
      priceIdr: row.priceIdr,
    };
  });
}

const slugInputSchema = z.string().trim().min(1).max(200);

/** E13-01: one published Original with its module list (no module bodies). */
export async function getPublishedOriginalBySlug(
  slug: string,
  database: CatalogDatabase = db,
): Promise<OriginalDetail | null> {
  const parsed = slugInputSchema.safeParse(slug);
  if (!parsed.success) return null;

  const [original] = await database
    .select({
      id: originals.id,
      slug: originals.slug,
      title: originals.title,
      authorName: originals.authorName,
      description: originals.description,
      coverKey: originals.coverKey,
      priceIdr: originals.priceIdr,
      sampleModuleCount: originals.sampleModuleCount,
      unbookId: originals.unbookId,
      interestSlug: interests.slug,
      interestName: interests.name,
    })
    .from(originals)
    .innerJoin(interests, eq(interests.id, originals.interestId))
    .where(and(eq(originals.slug, parsed.data), eq(originals.isPublished, true)))
    .limit(1);

  if (!original) return null;

  const moduleRows = original.unbookId
    ? await database
        .select({
          moduleId: modules.id,
          title: modules.title,
          summary: modules.summary,
          estimatedMinutes: modules.estimatedMinutes,
          sortOrder: modules.sortOrder,
        })
        .from(modules)
        .where(eq(modules.unbookId, original.unbookId))
        .orderBy(asc(modules.sortOrder), asc(modules.id))
    : [];

  return {
    id: original.id,
    slug: original.slug,
    title: original.title,
    authorName: original.authorName,
    description: original.description,
    coverUrl: resolveOriginalCoverUrl(original.coverKey),
    priceIdr: original.priceIdr,
    sampleModuleCount: original.sampleModuleCount,
    interest: { slug: original.interestSlug, name: original.interestName },
    modules: moduleRows.map((row, index) => ({
      moduleId: row.moduleId,
      title: row.title,
      summary: row.summary,
      estimatedMinutes: row.estimatedMinutes,
      isSample: index < original.sampleModuleCount,
    })),
  };
}
