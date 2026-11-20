import 'server-only';
import { and, count, eq, isNotNull, lt, or } from 'drizzle-orm';
import { db } from '@/db';
import { modules, unbooks } from '@/db/schema';
import type { Module, Unbook } from '@/db/schema';
import { getOriginalAccess } from '@/lib/originals/access';
import { z } from 'zod';
import { LearningError } from './errors';

/**
 * Server identity for every learning service call. It is always built from the
 * session user, never from client input.
 */
export const learningIdentitySchema = z.object({ userId: z.uuid() });
export type LearningIdentity = z.infer<typeof learningIdentitySchema>;

export type LearningTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type SelectableDatabase = Pick<LearningTransaction, 'select'>;

/** Validate an identity value that was already built from `requireUser()`. */
export function assertIdentity(identity: LearningIdentity): LearningIdentity {
  const parsed = learningIdentitySchema.safeParse(identity);
  if (!parsed.success) throw new LearningError('invalidInput');
  return parsed.data;
}

/**
 * An Original's Unbook belongs to the admin account, so ownership alone cannot
 * decide readability. The module's index must be inside the access window.
 */
async function originalModuleOpen(
  identity: LearningIdentity,
  module: Module,
  unbook: Unbook,
  database: SelectableDatabase,
): Promise<boolean> {
  if (!unbook.originalId) return false;
  const access = await getOriginalAccess({ userId: identity.userId }, unbook.originalId);
  if (access.reason === 'none') return false;
  if (access.full) return true;
  if (access.openModuleCount <= 0) return false;

  const [before] = await database
    .select({ value: count() })
    .from(modules)
    .where(
      and(eq(modules.unbookId, module.unbookId), lt(modules.sortOrder, module.sortOrder)),
    );
  return Number(before?.value ?? 0) < access.openModuleCount;
}

async function assertReadableModule(
  identity: LearningIdentity,
  module: Module,
  unbook: Unbook,
  database: SelectableDatabase,
): Promise<void> {
  if (unbook.takenDownAt) throw new LearningError('notFound');
  if (unbook.status !== 'ready') throw new LearningError('notFound');
  if (unbook.userId === identity.userId) return;
  if (await originalModuleOpen(identity, module, unbook, database)) return;
  throw new LearningError('notFound');
}

/**
 * The module's readable unbook, locked for update inside a transaction. A module
 * is owned by the user, or belongs to an Original whose access window opens that
 * module's index. Anything else is `notFound`, so other users' private modules
 * never leak. A taken-down Unbook is hidden from everyone, including its owner.
 */
export async function ownedReadyUnbook(
  tx: LearningTransaction,
  identity: LearningIdentity,
  moduleId: string,
): Promise<{ module: Module; unbook: Unbook }> {
  const [row] = await tx
    .select({ module: modules, unbook: unbooks })
    .from(modules)
    .innerJoin(unbooks, eq(unbooks.id, modules.unbookId))
    // Only the user's own Unbooks or Originals' Unbooks are candidates, so another user's private
    // Unbook row is never locked by this query.
    .where(
      and(
        eq(modules.id, moduleId),
        or(eq(unbooks.userId, identity.userId), isNotNull(unbooks.originalId)),
      ),
    )
    .for('update', { of: unbooks })
    .limit(1);
  if (!row) throw new LearningError('notFound');
  await assertReadableModule(identity, row.module, row.unbook, tx);
  return row;
}

/** Read-only variant of `ownedReadyUnbook` for queries. */
export async function ownedReadyUnbookRead(
  identity: LearningIdentity,
  moduleId: string,
): Promise<{ module: Module; unbook: Unbook }> {
  const [row] = await db
    .select({ module: modules, unbook: unbooks })
    .from(modules)
    .innerJoin(unbooks, eq(unbooks.id, modules.unbookId))
    .where(eq(modules.id, moduleId))
    .limit(1);
  if (!row) throw new LearningError('notFound');
  await assertReadableModule(identity, row.module, row.unbook, db);
  return row;
}
