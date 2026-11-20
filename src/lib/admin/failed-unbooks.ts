import 'server-only';
import { and, desc, eq, lt, or, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { sources, unbooks, users } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/session';
import { AdminError } from './errors';

const PAGE_SIZE = 20;

export type FailedUnbookRow = {
  id: string;
  title: string;
  stage: string | null;
  errorCode: string | null;
  ownerEmail: string | null;
  createdAt: Date;
};

export type FailedUnbookPage = { items: FailedUnbookRow[]; nextCursor: string | null };

const listSchema = z.strictObject({ cursor: z.string().trim().max(500).optional() });

type Cursor = { createdAt: Date; id: string };

function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify({ t: cursor.createdAt.toISOString(), id: cursor.id })).toString(
    'base64url',
  );
}

function decodeCursor(value: string): Cursor | null {
  try {
    const parsed = z
      .strictObject({ t: z.iso.datetime(), id: z.uuid() })
      .safeParse(JSON.parse(Buffer.from(value, 'base64url').toString('utf8')));
    if (!parsed.success) return null;
    return { createdAt: new Date(parsed.data.t), id: parsed.data.id };
  } catch {
    return null;
  }
}

/** E16-06: failed Unbooks with stage and the safe error code stored on the source. */
export async function listFailedUnbooks(input: unknown = {}): Promise<FailedUnbookPage> {
  await requireAdmin('/admin/unbooks');
  const parsed = listSchema.safeParse(input ?? {});
  if (!parsed.success) throw new AdminError('invalidInput');
  const cursor = parsed.data.cursor ? decodeCursor(parsed.data.cursor) : null;
  if (parsed.data.cursor && !cursor) throw new AdminError('invalidInput');

  const conditions: SQL<unknown>[] = [eq(unbooks.status, 'failed')];
  if (cursor) {
    const after = or(
      lt(unbooks.createdAt, cursor.createdAt),
      and(eq(unbooks.createdAt, cursor.createdAt), lt(unbooks.id, cursor.id)),
    );
    if (after) conditions.push(after);
  }

  const rows = await db
    .select({
      id: unbooks.id,
      title: unbooks.title,
      stage: unbooks.currentStage,
      errorCode: sources.errorCode,
      ownerEmail: users.email,
      createdAt: unbooks.createdAt,
    })
    .from(unbooks)
    .leftJoin(sources, eq(sources.id, unbooks.sourceId))
    .leftJoin(users, eq(users.id, unbooks.userId))
    .where(and(...conditions))
    .orderBy(desc(unbooks.createdAt), desc(unbooks.id))
    .limit(PAGE_SIZE + 1);

  const items = rows.slice(0, PAGE_SIZE);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > PAGE_SIZE && last ? encodeCursor(last) : null,
  };
}
