import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { originals } from '@/db/schema';

export type OriginalReaderHeader = {
  originalId: string;
  slug: string;
  title: string;
  authorName: string;
  priceIdr: number;
};

/** E13-02: the Original that owns this Unbook, if any (used by the reader). */
export async function loadOriginalForUnbook(
  unbookId: string,
): Promise<OriginalReaderHeader | null> {
  const [row] = await db
    .select({
      originalId: originals.id,
      slug: originals.slug,
      title: originals.title,
      authorName: originals.authorName,
      priceIdr: originals.priceIdr,
    })
    .from(originals)
    .where(eq(originals.unbookId, unbookId))
    .limit(1);
  return row ?? null;
}
