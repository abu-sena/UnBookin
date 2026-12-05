import 'server-only';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { originals } from '@/db/schema';
import { getPublishedOriginalBySlug } from '@/lib/originals/queries';

/**
 * Deduplicates the catalog query between `generateMetadata` and the page.
 * `getPublishedOriginalBySlug` already limits to published Originals.
 */
export const loadPublishedOriginal = cache(getPublishedOriginalBySlug);

/**
 * The reader route needs the Original's Unbook id; the shared catalog read model
 * does not expose it yet (proposed addition to `OriginalDetail`).
 */
export async function loadOriginalUnbookId(originalId: string): Promise<string | null> {
  const [row] = await db
    .select({ unbookId: originals.unbookId })
    .from(originals)
    .where(eq(originals.id, originalId))
    .limit(1);
  return row?.unbookId ?? null;
}
