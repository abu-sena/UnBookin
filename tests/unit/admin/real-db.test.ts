import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth/session', () => ({ requireAdmin: mocks.requireAdmin }));

import { and, eq, inArray } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@/db/schema';

/**
 * REAL-DB admin check. SKIPPED unless ADMIN_DB_URL is set.
 * Safety: local host only and the database name must contain "test".
 */
const URL_VALUE = process.env.ADMIN_DB_URL ?? '';

function assertLocalTestDatabase(value: string): void {
  const parsed = new URL(value);
  const host = parsed.hostname;
  const name = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!['127.0.0.1', 'localhost'].includes(host) || !name.includes('test')) {
    throw new Error('ADMIN_DB_URL must be a local database whose name includes "test".');
  }
}

const limits = {
  unbooksPerMonth: 8,
  unbooksFairUse: 8,
  maxPagesPerSource: 500,
  maxFileMb: 100,
  mentorMessagesPerMonth: 300,
  originalsAccess: 'full' as const,
  modelTier: 'main' as const,
};

describe.skipIf(!URL_VALUE)('admin actions real DB (isolated local DB)', () => {
  let client: ReturnType<typeof postgres>;
  let database: PostgresJsDatabase<typeof schema>;
  const adminId = randomUUID();
  const targetId = randomUUID();
  const interestId = randomUUID();
  const unbookId = randomUUID();
  const originalId = randomUUID();
  const requestId = randomUUID();
  const sessionToken = `admin-test-${randomUUID()}`;

  beforeAll(async () => {
    assertLocalTestDatabase(URL_VALUE);
    const inherited = process.env.DATABASE_URL;
    if (inherited && inherited !== URL_VALUE) {
      throw new Error('DATABASE_URL must be unset or equal to ADMIN_DB_URL for this test.');
    }
    process.env.DATABASE_URL = URL_VALUE;
    client = postgres(URL_VALUE, { prepare: false, max: 2 });
    database = drizzle(client, { schema, casing: 'snake_case' });

    mocks.requireAdmin.mockResolvedValue({ id: adminId, role: 'admin' });

    await database.insert(schema.users).values([
      { id: adminId, name: 'Admin Real DB', email: `admin-${adminId}@example.com`, role: 'admin' },
      { id: targetId, name: 'Target Real DB', email: `target-${targetId}@example.com` },
    ]);
    await database
      .insert(schema.plans)
      .values({
        code: 'pro_monthly',
        name: 'Pro Bulanan',
        priceIdr: 59000,
        interval: 'month',
        limits,
      })
      .onConflictDoNothing({ target: schema.plans.code });
    await database.insert(schema.interests).values({
      id: interestId,
      slug: `admin-check-${randomUUID().slice(0, 8)}`,
      name: 'Admin Check',
      colorToken: 'primary',
    });
    await database.insert(schema.sessions).values({
      sessionToken,
      userId: targetId,
      expires: new Date(Date.now() + 60 * 60 * 1000),
    });
  });

  afterAll(async () => {
    if (database) {
      await database.delete(schema.auditLogs).where(eq(schema.auditLogs.actorId, adminId));
      await database.delete(schema.takedownRequests).where(eq(schema.takedownRequests.id, requestId));
      await database.delete(schema.originals).where(eq(schema.originals.id, originalId));
      await database.delete(schema.unbooks).where(eq(schema.unbooks.id, unbookId));
      await database.delete(schema.interests).where(eq(schema.interests.id, interestId));
      await database.delete(schema.users).where(inArray(schema.users.id, [adminId, targetId]));
    }
    await client?.end({ timeout: 5 });
  });

  it('grants a temporary plan, disables the user and takes content down with audit rows', async () => {
    const usersAdmin = await import('@/lib/admin/users');
    const activePlan = await import('@/lib/billing/active-plan');
    const takedown = await import('@/lib/admin/takedown');

    const grant = await usersAdmin.grantTemporaryPlan({
      userId: targetId,
      planCode: 'pro_monthly',
      days: 7,
    });
    expect(grant.periodEnd.getTime()).toBeGreaterThan(Date.now());

    const plan = await activePlan.resolveActivePlan(targetId);
    expect(plan).toMatchObject({ code: 'pro_monthly', byok: false });
    expect(plan?.currentPeriodEnd?.getTime()).toBe(grant.periodEnd.getTime());

    await usersAdmin.setUserDisabled({ userId: targetId, disabled: true });
    const [disabled] = await database
      .select({ disabledAt: schema.users.disabledAt })
      .from(schema.users)
      .where(eq(schema.users.id, targetId));
    expect(disabled?.disabledAt).toBeInstanceOf(Date);
    const sessions = await database
      .select({ id: schema.sessions.sessionToken })
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, targetId));
    expect(sessions).toHaveLength(0);

    await database.insert(schema.unbooks).values({
      id: unbookId,
      userId: adminId,
      title: 'Admin Unbook',
      interestId,
      status: 'ready',
    });
    await database.insert(schema.originals).values({
      id: originalId,
      slug: `admin-original-${randomUUID().slice(0, 8)}`,
      title: 'Admin Original',
      authorName: 'Admin',
      interestId,
      priceIdr: 10000,
      isPublished: true,
      unbookId,
    });
    await database.insert(schema.takedownRequests).values({
      id: requestId,
      reporterName: 'Reporter',
      reporterEmail: 'reporter@example.com',
      workTitle: 'Work',
      description: 'Claim',
      targetRef: unbookId,
    });

    await takedown.resolveTakedown({ requestId, action: 'take_down', unbookId });

    const [takenDown] = await database
      .select({ takenDownAt: schema.unbooks.takenDownAt })
      .from(schema.unbooks)
      .where(eq(schema.unbooks.id, unbookId));
    expect(takenDown?.takenDownAt).toBeInstanceOf(Date);
    const [original] = await database
      .select({ isPublished: schema.originals.isPublished })
      .from(schema.originals)
      .where(eq(schema.originals.id, originalId));
    expect(original?.isPublished).toBe(false);
    const [request] = await database
      .select({ status: schema.takedownRequests.status })
      .from(schema.takedownRequests)
      .where(eq(schema.takedownRequests.id, requestId));
    expect(request?.status).toBe('resolved');

    const audits = await database
      .select({ action: schema.auditLogs.action })
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.actorId, adminId),
          inArray(schema.auditLogs.action, [
            'subscription.grant',
            'user.disable',
            'unbook.take_down',
          ]),
        ),
      );
    expect(audits.map((row) => row.action).sort()).toEqual([
      'subscription.grant',
      'unbook.take_down',
      'user.disable',
    ]);
  });
});
