import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { interests, modules, originals, sources, unbooks } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/session';
import { ModuleContent } from '@/lib/engine/module-content';
import { sendSourceUploaded } from '@/inngest/events';
import { retrySourceProcessing } from '@/lib/sources/lifecycle';
import { logAudit } from './audit';
import { AdminError } from './errors';

const SLUG = /^[a-z0-9][a-z0-9-]*$/;

const createSchema = z.strictObject({
  slug: z.string().trim().min(1).max(120).regex(SLUG),
  title: z.string().trim().min(1).max(200),
  authorName: z.string().trim().min(1).max(160),
  interestId: z.uuid(),
  priceIdr: z.number().int().min(0).max(100_000_000),
  description: z.string().trim().max(2000).nullable().optional(),
  sampleModuleCount: z.number().int().min(0).max(50).default(1),
});

const updateSchema = z
  .strictObject({
    id: z.uuid(),
    slug: z.string().trim().min(1).max(120).regex(SLUG).optional(),
    title: z.string().trim().min(1).max(200).optional(),
    authorName: z.string().trim().min(1).max(160).optional(),
    interestId: z.uuid().optional(),
    priceIdr: z.number().int().min(0).max(100_000_000).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    sampleModuleCount: z.number().int().min(0).max(50).optional(),
  })
  .refine((value) => Object.keys(value).length > 1);

export type AdminOriginalRow = {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  interestId: string;
  interestName: string | null;
  priceIdr: number;
  description: string | null;
  sampleModuleCount: number;
  isPublished: boolean;
  unbookId: string | null;
  unbookStatus: 'queued' | 'outlining' | 'generating' | 'ready' | 'failed' | null;
  takenDownAt: Date | null;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === '23505'
  );
}

export async function listAdminOriginals(): Promise<AdminOriginalRow[]> {
  await requireAdmin('/admin/originals');
  const rows = await db
    .select({
      id: originals.id,
      slug: originals.slug,
      title: originals.title,
      authorName: originals.authorName,
      interestId: originals.interestId,
      interestName: interests.name,
      priceIdr: originals.priceIdr,
      description: originals.description,
      sampleModuleCount: originals.sampleModuleCount,
      isPublished: originals.isPublished,
      unbookId: originals.unbookId,
      unbookStatus: unbooks.status,
      takenDownAt: unbooks.takenDownAt,
    })
    .from(originals)
    .leftJoin(interests, eq(interests.id, originals.interestId))
    .leftJoin(unbooks, eq(unbooks.id, originals.unbookId))
    .orderBy(asc(originals.title));
  return rows;
}

export async function createOriginal(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/originals');
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');

  try {
    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(originals)
        .values(parsed.data)
        .returning({ id: originals.id });
      if (!created) throw new AdminError('processingFailed');
      await logAudit(
        {
          actorId: actor.id,
          action: 'original.create',
          targetType: 'original',
          targetId: created.id,
          meta: { slug: parsed.data.slug, priceIdr: parsed.data.priceIdr },
        },
        tx,
      );
      return { id: created.id };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AdminError('conflict');
    throw error;
  }
}

const attachSchema = z.strictObject({ originalId: z.uuid(), sourceId: z.uuid() });

/**
 * E13-03: link an admin-uploaded source to an Original and hand it to the normal
 * generation pipeline. No generation logic is copied here.
 */
export async function attachManuscript(input: unknown): Promise<{ unbookId: string }> {
  const actor = await requireAdmin('/admin/originals');
  const parsed = attachSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { originalId, sourceId } = parsed.data;

  const [original] = await db
    .select({ id: originals.id })
    .from(originals)
    .where(eq(originals.id, originalId))
    .limit(1);
  if (!original) throw new AdminError('notFound');

  const [source] = await db
    .select({ id: sources.id })
    .from(sources)
    .where(and(eq(sources.id, sourceId), eq(sources.userId, actor.id)))
    .limit(1);
  if (!source) throw new AdminError('notFound');

  const [unbook] = await db
    .select({ id: unbooks.id, status: unbooks.status })
    .from(unbooks)
    .where(and(eq(unbooks.sourceId, sourceId), eq(unbooks.userId, actor.id)))
    .limit(1);
  if (!unbook) throw new AdminError('notFound');

  await db.transaction(async (tx) => {
    await tx.update(originals).set({ unbookId: unbook.id }).where(eq(originals.id, originalId));
    await tx.update(unbooks).set({ originalId }).where(eq(unbooks.id, unbook.id));
    await logAudit(
      {
        actorId: actor.id,
        action: 'original.attach',
        targetType: 'original',
        targetId: originalId,
        meta: { sourceId, unbookId: unbook.id },
      },
      tx,
    );
  });

  try {
    if (unbook.status === 'failed') {
      await retrySourceProcessing(actor.id, unbook.id);
    } else if (unbook.status === 'queued') {
      await sendSourceUploaded({ sourceId, userId: actor.id, unbookId: unbook.id });
    }
  } catch {
    // Linking is committed; the admin can retry the normal pipeline from the UI.
  }

  return { unbookId: unbook.id };
}

const moduleSchema = z.strictObject({ moduleId: z.uuid(), content: ModuleContent });

/** E13-03: only modules that belong to an Original's Unbook can be edited. */
export async function updateOriginalModule(input: unknown): Promise<{ moduleId: string }> {
  const actor = await requireAdmin('/admin/originals');
  const parsed = moduleSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { moduleId, content } = parsed.data;

  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ moduleId: modules.id, originalId: originals.id })
      .from(modules)
      .innerJoin(unbooks, eq(unbooks.id, modules.unbookId))
      .innerJoin(originals, eq(originals.unbookId, unbooks.id))
      .where(eq(modules.id, moduleId))
      .limit(1);
    if (!owned) throw new AdminError('notFound');

    await tx
      .update(modules)
      .set({ content, estimatedMinutes: content.estimatedMinutes })
      .where(eq(modules.id, moduleId));
    await logAudit(
      {
        actorId: actor.id,
        action: 'original.module_update',
        targetType: 'module',
        targetId: moduleId,
        meta: { originalId: owned.originalId },
      },
      tx,
    );
    return { moduleId };
  });
}

const publishSchema = z.strictObject({ originalId: z.uuid(), published: z.boolean() });

/** E13-03: publishing needs a ready, non-taken-down Unbook. */
export async function setOriginalPublished(input: unknown): Promise<{ published: boolean }> {
  const actor = await requireAdmin('/admin/originals');
  const parsed = publishSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { originalId, published } = parsed.data;

  return db.transaction(async (tx) => {
    const [original] = await tx
      .select({ id: originals.id, unbookId: originals.unbookId })
      .from(originals)
      .where(eq(originals.id, originalId))
      .limit(1);
    if (!original) throw new AdminError('notFound');

    if (published) {
      if (!original.unbookId) throw new AdminError('conflict');
      const [unbook] = await tx
        .select({ status: unbooks.status, takenDownAt: unbooks.takenDownAt })
        .from(unbooks)
        .where(eq(unbooks.id, original.unbookId))
        .limit(1);
      if (!unbook || unbook.status !== 'ready' || unbook.takenDownAt !== null) {
        throw new AdminError('conflict');
      }
    }

    await tx.update(originals).set({ isPublished: published }).where(eq(originals.id, originalId));
    await logAudit(
      {
        actorId: actor.id,
        action: published ? 'original.publish' : 'original.unpublish',
        targetType: 'original',
        targetId: originalId,
        meta: { unbookId: original.unbookId },
      },
      tx,
    );
    return { published };
  });
}

export async function updateOriginal(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/originals');
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { id, ...changes } = parsed.data;

  try {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(originals)
        .set(changes)
        .where(eq(originals.id, id))
        .returning({ id: originals.id });
      if (!updated) throw new AdminError('notFound');
      await logAudit(
        {
          actorId: actor.id,
          action: 'original.update',
          targetType: 'original',
          targetId: id,
          meta: { slug: changes.slug ?? null, priceIdr: changes.priceIdr ?? null },
        },
        tx,
      );
      return { id };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AdminError('conflict');
    throw error;
  }
}
