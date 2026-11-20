import 'server-only';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { originals, takedownRequests, unbooks } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/session';
import { logAudit } from './audit';
import { AdminError } from './errors';

export type TakedownRequestRow = {
  id: string;
  reporterName: string;
  reporterEmail: string;
  workTitle: string;
  description: string;
  targetRef: string;
  status: string;
  createdAt: Date;
};

const listSchema = z.strictObject({
  status: z.enum(['pending', 'resolved', 'rejected']).optional(),
});

export async function listTakedownRequests(input: unknown = {}): Promise<TakedownRequestRow[]> {
  await requireAdmin('/admin/takedowns');
  const parsed = listSchema.safeParse(input ?? {});
  if (!parsed.success) throw new AdminError('invalidInput');

  const query = db
    .select({
      id: takedownRequests.id,
      reporterName: takedownRequests.reporterName,
      reporterEmail: takedownRequests.reporterEmail,
      workTitle: takedownRequests.workTitle,
      description: takedownRequests.description,
      targetRef: takedownRequests.targetRef,
      status: takedownRequests.status,
      createdAt: takedownRequests.createdAt,
    })
    .from(takedownRequests)
    .orderBy(desc(takedownRequests.createdAt));

  if (parsed.data.status) return query.where(eq(takedownRequests.status, parsed.data.status));
  return query;
}

const resolveSchema = z.strictObject({
  requestId: z.uuid(),
  action: z.enum(['take_down', 'reject']),
  unbookId: z.uuid().optional(),
});

export type ResolveTakedownResult = { status: 'resolved' | 'rejected' };

/**
 * E16-05: taking down hides the Unbook from its owner and unpublishes any
 * Original built on it. The audit row commits with the change.
 */
export async function resolveTakedown(input: unknown): Promise<ResolveTakedownResult> {
  const actor = await requireAdmin('/admin/takedowns');
  const parsed = resolveSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { requestId, action, unbookId } = parsed.data;

  return db.transaction(async (tx) => {
    const [request] = await tx
      .select({ id: takedownRequests.id })
      .from(takedownRequests)
      .where(eq(takedownRequests.id, requestId))
      .limit(1);
    if (!request) throw new AdminError('notFound');

    if (action === 'reject') {
      await tx
        .update(takedownRequests)
        .set({ status: 'rejected' })
        .where(eq(takedownRequests.id, requestId));
      await logAudit(
        {
          actorId: actor.id,
          action: 'takedown.reject',
          targetType: 'takedown_request',
          targetId: requestId,
        },
        tx,
      );
      return { status: 'rejected' as const };
    }

    if (!unbookId) throw new AdminError('invalidInput');
    const [unbook] = await tx
      .select({ id: unbooks.id })
      .from(unbooks)
      .where(eq(unbooks.id, unbookId))
      .limit(1);
    if (!unbook) throw new AdminError('notFound');

    await tx.update(unbooks).set({ takenDownAt: new Date() }).where(eq(unbooks.id, unbookId));
    await tx.update(originals).set({ isPublished: false }).where(eq(originals.unbookId, unbookId));
    await tx
      .update(takedownRequests)
      .set({ status: 'resolved' })
      .where(eq(takedownRequests.id, requestId));
    await logAudit(
      {
        actorId: actor.id,
        action: 'unbook.take_down',
        targetType: 'unbook',
        targetId: unbookId,
        meta: { requestId },
      },
      tx,
    );
    return { status: 'resolved' as const };
  });
}
