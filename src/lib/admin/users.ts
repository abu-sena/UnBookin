import 'server-only';
import { and, count, desc, eq, ilike, isNull, lt, max, or, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import {
  plans,
  sessions,
  subscriptions,
  unbooks,
  usageCounters,
  users,
  xpEvents,
} from '@/db/schema';
import type { Plan } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/session';
import { resolveActivePlan } from '@/lib/billing/active-plan';
import { logAudit } from './audit';
import { AdminError } from './errors';

const PAGE_SIZE = 20;
const UUID = z.uuid();

export type AdminUserRow = {
  id: string;
  name: string | null;
  email: string | null;
  role: 'user' | 'admin';
  disabledAt: Date | null;
  createdAt: Date;
};

export type AdminUserPage = { items: AdminUserRow[]; nextCursor: string | null };

export type AdminUserDetail = AdminUserRow & {
  planCode: Plan['code'];
  planByok: boolean;
  currentPeriodEnd: Date | null;
  usage: {
    period: string;
    unbooksUsed: number;
    mentorMessagesUsed: number;
    pagesProcessed: number;
  } | null;
  unbookCount: number;
  lastActivityAt: Date | null;
};

const searchSchema = z.strictObject({
  q: z.string().trim().max(120).default(''),
  cursor: z.string().trim().max(500).optional(),
});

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

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/** E16-02: email/name prefix search, newest first, 20 per page. */
export async function searchUsers(input: unknown): Promise<AdminUserPage> {
  await requireAdmin('/admin/users');
  const parsed = searchSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { q } = parsed.data;
  const cursor = parsed.data.cursor ? decodeCursor(parsed.data.cursor) : null;
  if (parsed.data.cursor && !cursor) throw new AdminError('invalidInput');

  const conditions: SQL<unknown>[] = [isNull(users.deletedAt)];
  if (q) {
    const pattern = `${escapeLike(q)}%`;
    const search = or(ilike(users.email, pattern), ilike(users.name, pattern));
    if (search) conditions.push(search);
  }
  if (cursor) {
    const after = or(
      lt(users.createdAt, cursor.createdAt),
      and(eq(users.createdAt, cursor.createdAt), lt(users.id, cursor.id)),
    );
    if (after) conditions.push(after);
  }

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      disabledAt: users.disabledAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(...conditions))
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(PAGE_SIZE + 1);

  const items = rows.slice(0, PAGE_SIZE);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > PAGE_SIZE && last ? encodeCursor(last) : null,
  };
}

/** E16-02: one user with plan, usage, Unbook count and last activity. No module content. */
export async function getAdminUser(id: unknown): Promise<AdminUserDetail> {
  await requireAdmin('/admin/users');
  const parsed = UUID.safeParse(id);
  if (!parsed.success) throw new AdminError('invalidInput');

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      disabledAt: users.disabledAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(eq(users.id, parsed.data), isNull(users.deletedAt)))
    .limit(1);
  if (!user) throw new AdminError('notFound');

  const [plan, usageRows, unbookRows, activityRows] = await Promise.all([
    resolveActivePlan(user.id),
    db
      .select({
        period: usageCounters.period,
        unbooksUsed: usageCounters.unbooksUsed,
        mentorMessagesUsed: usageCounters.mentorMessagesUsed,
        pagesProcessed: usageCounters.pagesProcessed,
      })
      .from(usageCounters)
      .where(eq(usageCounters.userId, user.id))
      .orderBy(desc(usageCounters.period))
      .limit(1),
    db.select({ value: count() }).from(unbooks).where(eq(unbooks.userId, user.id)),
    db
      .select({ value: max(xpEvents.createdAt) })
      .from(xpEvents)
      .where(eq(xpEvents.userId, user.id)),
  ]);

  return {
    ...user,
    planCode: plan?.code ?? 'free',
    planByok: plan?.byok ?? false,
    currentPeriodEnd: plan?.currentPeriodEnd ?? null,
    usage: usageRows[0] ?? null,
    unbookCount: Math.max(0, Number(unbookRows[0]?.value ?? 0)),
    lastActivityAt: activityRows[0]?.value ?? null,
  };
}

const grantSchema = z.strictObject({
  userId: z.uuid(),
  planCode: z.enum(['pro_monthly', 'pro_yearly', 'byok_monthly', 'byok_yearly']),
  days: z.number().int().min(1).max(90),
});

export type GrantTemporaryPlanResult = { subscriptionId: string; periodEnd: Date };

/**
 * E16-02: a free temporary period, recorded without a payment. The audit row is
 * written in the same transaction as the subscription insert.
 */
export async function grantTemporaryPlan(input: unknown): Promise<GrantTemporaryPlanResult> {
  const actor = await requireAdmin('/admin/users');
  const parsed = grantSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { userId, planCode, days } = parsed.data;
  const now = new Date();
  const periodEnd = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  return db.transaction(async (tx) => {
    const [plan] = await tx
      .select({ code: plans.code })
      .from(plans)
      .where(and(eq(plans.code, planCode), eq(plans.isActive, true)))
      .limit(1);
    if (!plan) throw new AdminError('invalidInput');

    const [target] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);
    if (!target) throw new AdminError('notFound');

    const [created] = await tx
      .insert(subscriptions)
      .values({
        userId,
        planCode,
        status: 'active',
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      })
      .returning({ id: subscriptions.id });
    if (!created) throw new AdminError('processingFailed');

    await logAudit(
      {
        actorId: actor.id,
        action: 'subscription.grant',
        targetType: 'subscription',
        targetId: created.id,
        meta: { userId, planCode, days },
      },
      tx,
    );

    return { subscriptionId: created.id, periodEnd };
  });
}

const disableSchema = z.strictObject({ userId: z.uuid(), disabled: z.boolean() });

export type SetUserDisabledResult = { disabled: boolean; disabledAt: Date | null };

/**
 * E16-02: disable revokes every session and keeps the data. An admin can never
 * disable themselves or another admin. One audit row per change.
 */
export async function setUserDisabled(input: unknown): Promise<SetUserDisabledResult> {
  const actor = await requireAdmin('/admin/users');
  const parsed = disableSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { userId, disabled } = parsed.data;

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);
    if (!target) throw new AdminError('notFound');
    if (target.id === actor.id || target.role === 'admin') throw new AdminError('forbidden');

    const disabledAt = disabled ? new Date() : null;
    await tx.update(users).set({ disabledAt }).where(eq(users.id, userId));
    if (disabled) await tx.delete(sessions).where(eq(sessions.userId, userId));

    await logAudit(
      {
        actorId: actor.id,
        action: disabled ? 'user.disable' : 'user.enable',
        targetType: 'user',
        targetId: userId,
      },
      tx,
    );

    return { disabled, disabledAt };
  });
}

/** Kept for callers that need the next page key shape without importing internals. */
export { PAGE_SIZE as ADMIN_USERS_PAGE_SIZE };
