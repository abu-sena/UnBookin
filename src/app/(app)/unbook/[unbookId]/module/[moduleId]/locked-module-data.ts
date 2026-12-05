import 'server-only';
import { and, count, eq, lt } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { modules, originals, unbooks } from '@/db/schema';
import type { LearningIdentity } from '@/lib/learning/identity';
import { getOriginalAccess } from '@/lib/originals/access';

export type LockedOriginalModule = {
  originalId: string;
  slug: string;
  title: string;
  authorName: string;
  priceIdr: number;
  moduleTitle: string;
};

/**
 * E13-02: detect a module that is visible but outside the reader's access
 * window, so the reader shows a buy/upgrade notice instead of a raw 404.
 * Owner modules and already-open modules return `null`.
 */
export async function loadLockedOriginalModule(
  identity: LearningIdentity,
  unbookId: string,
  moduleId: string,
): Promise<LockedOriginalModule | null> {
  if (!z.uuid().safeParse(unbookId).success || !z.uuid().safeParse(moduleId).success) {
    return null;
  }

  const [row] = await db
    .select({
      originalId: originals.id,
      slug: originals.slug,
      title: originals.title,
      authorName: originals.authorName,
      priceIdr: originals.priceIdr,
      moduleTitle: modules.title,
      sortOrder: modules.sortOrder,
    })
    .from(modules)
    .innerJoin(unbooks, eq(unbooks.id, modules.unbookId))
    .innerJoin(originals, eq(originals.id, unbooks.originalId))
    .where(and(eq(modules.id, moduleId), eq(unbooks.id, unbookId)))
    .limit(1);
  if (!row) return null;

  const access = await getOriginalAccess(identity, row.originalId);
  if (access.reason === 'none' || access.full) return null;
  if (access.openModuleCount <= 0) return toLocked(row);

  const [before] = await db
    .select({ value: count() })
    .from(modules)
    .where(and(eq(modules.unbookId, unbookId), lt(modules.sortOrder, row.sortOrder)));
  return Number(before?.value ?? 0) < access.openModuleCount ? null : toLocked(row);
}

function toLocked(row: {
  originalId: string;
  slug: string;
  title: string;
  authorName: string;
  priceIdr: number;
  moduleTitle: string;
}): LockedOriginalModule {
  return {
    originalId: row.originalId,
    slug: row.slug,
    title: row.title,
    authorName: row.authorName,
    priceIdr: row.priceIdr,
    moduleTitle: row.moduleTitle,
  };
}
