import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@/db/schema';

/**
 * REAL-DB scheduler integration. SKIPPED unless NOTIFY_DB_URL is set.
 * Safety: local host only, the database name must include "test", fixtures use
 * fresh UUIDs, and email sending is disabled for the run.
 */
const URL_VALUE = process.env.NOTIFY_DB_URL ?? '';

function assertLocalTestDatabase(value: string): void {
  const parsed = new URL(value);
  const host = parsed.hostname;
  const name = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!['127.0.0.1', 'localhost'].includes(host) || !name.includes('test')) {
    throw new Error('NOTIFY_DB_URL must be a local database whose name includes "test".');
  }
}

describe.skipIf(!URL_VALUE)('notify schedule real-DB integration', () => {
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;
  let userId = '';
  let interestId = '';

  beforeAll(async () => {
    assertLocalTestDatabase(URL_VALUE);
    const inherited = process.env.DATABASE_URL;
    if (inherited && inherited !== URL_VALUE) {
      throw new Error('DATABASE_URL must be unset or equal to NOTIFY_DB_URL for this test.');
    }
    process.env.DATABASE_URL = URL_VALUE;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    delete process.env.NOTIFY_UNSUBSCRIBE_SECRET;

    client = postgres(URL_VALUE, { prepare: false, max: 5 });
    db = drizzle(client, { schema, casing: 'snake_case' });

    userId = randomUUID();
    interestId = randomUUID();
    await db.insert(schema.users).values({
      id: userId,
      name: 'M9 Notify Real DB',
      email: `m9-notify-${randomUUID()}@example.test`,
    });
    await db.insert(schema.profiles).values({
      userId,
      timezone: 'Asia/Jakarta',
      onboardedAt: new Date('2026-11-01T00:00:00Z'),
    });
    await db.insert(schema.interests).values({
      id: interestId,
      slug: `notify-${randomUUID()}`,
      name: 'Notify Test',
      colorToken: 'primary',
    });
    const unbookId = randomUUID();
    await db.insert(schema.unbooks).values({
      id: unbookId,
      userId,
      title: 'Notifikasi Uji',
      interestId,
      status: 'ready',
    });
    const moduleId = randomUUID();
    await db.insert(schema.modules).values({ id: moduleId, unbookId, sortOrder: 0, title: 'Modul' });
    const dueAt = new Date('2026-11-19T23:00:00Z');
    const cardIds = Array.from({ length: 5 }, () => randomUUID());
    await db.insert(schema.reviewCards).values(
      cardIds.map((id) => ({ id, moduleId, front: 'Depan', back: 'Belakang' })),
    );
    await db.insert(schema.cardStates).values(
      cardIds.map((cardId) => ({ userId, cardId, dueAt })),
    );
  });

  afterAll(async () => {
    if (db && userId) await db.delete(schema.users).where(eq(schema.users.id, userId));
    if (db && interestId) await db.delete(schema.interests).where(eq(schema.interests.id, interestId));
    await client?.end({ timeout: 5 });
  });

  it('runs twice at local 07:00 and creates exactly one review_due row', async () => {
    const { runNotifySchedule } = await import('@/inngest/notify-schedule');
    const now = new Date('2026-11-20T00:00:00Z'); // 07:00 Asia/Jakarta
    await runNotifySchedule(now);
    await runNotifySchedule(now);

    const rows = await db
      .select()
      .from(schema.notifications)
      .where(and(eq(schema.notifications.userId, userId), eq(schema.notifications.kind, 'review_due')));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      dedupeKey: 'review_due:2026-11-20',
      emailStatus: 'skipped',
    });
    expect(rows[0]?.data).toMatchObject({ dueCount: 5 });
  });
});
