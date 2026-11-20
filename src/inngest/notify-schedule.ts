import 'server-only';
import { and, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  cardStates,
  moduleProgress,
  profiles,
  subscriptions,
  userStats,
  users,
  xpEvents,
} from '@/db/schema';
import { notify } from '@/lib/notify';
import type { NotificationEvent } from '@/lib/notify/types';
import {
  hasWeeklyActivity,
  isStreakAtRisk,
  localDayBounds,
  localWeekWindow,
  meetsReviewThreshold,
  renewalDaysLeft,
  resolveLocalClock,
  slotFor,
} from '@/lib/notify/schedule';
import { inngest } from './client';

const PROFILE_BATCH = 200;

type ProfileRow = { userId: string; timezone: string };

async function listBatch(cursor: string | null): Promise<ProfileRow[]> {
  const conditions = [
    isNotNull(profiles.onboardedAt),
    isNull(users.disabledAt),
    isNull(users.deletedAt),
  ];
  if (cursor) conditions.push(gt(profiles.userId, cursor));
  return db
    .select({ userId: profiles.userId, timezone: profiles.timezone })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(...conditions))
    .orderBy(profiles.userId)
    .limit(PROFILE_BATCH);
}

function groupByZone(rows: readonly ProfileRow[]): Map<string, ProfileRow[]> {
  const groups = new Map<string, ProfileRow[]>();
  for (const row of rows) {
    const list = groups.get(row.timezone) ?? [];
    list.push(row);
    groups.set(row.timezone, list);
  }
  return groups;
}

async function emit(userId: string, event: NotificationEvent): Promise<boolean> {
  try {
    const result = await notify(userId, event);
    return result.status === 'created';
  } catch {
    // A single bad user must not abort the whole scheduled batch.
    console.error('notify-schedule: notification failed');
    return false;
  }
}

async function reviewDueEvents(
  now: Date,
  rows: readonly ProfileRow[],
): Promise<Array<{ userId: string; dueCount: number }>> {
  const result: Array<{ userId: string; dueCount: number }> = [];
  for (const [timezone, group] of groupByZone(rows)) {
    const { nextDayStart } = localDayBounds(now, timezone);
    const ids = group.map((row) => row.userId);
    const counts = await db
      .select({ userId: cardStates.userId, value: sql<number>`count(*)` })
      .from(cardStates)
      .where(and(inArray(cardStates.userId, ids), lt(cardStates.dueAt, nextDayStart)))
      .groupBy(cardStates.userId);
    for (const row of counts) {
      const dueCount = Number(row.value ?? 0);
      if (meetsReviewThreshold(dueCount)) result.push({ userId: row.userId, dueCount });
    }
  }
  return result;
}

async function streakRiskEvents(
  now: Date,
  rows: readonly ProfileRow[],
): Promise<Array<{ userId: string; streakDays: number }>> {
  const result: Array<{ userId: string; streakDays: number }> = [];
  for (const [timezone, group] of groupByZone(rows)) {
    const { dayStart } = localDayBounds(now, timezone);
    const ids = group.map((row) => row.userId);
    const [stats, active] = await Promise.all([
      db
        .select({ userId: userStats.userId, currentStreak: userStats.currentStreak })
        .from(userStats)
        .where(inArray(userStats.userId, ids)),
      db
        .select({ userId: xpEvents.userId })
        .from(xpEvents)
        .where(and(inArray(xpEvents.userId, ids), gte(xpEvents.createdAt, dayStart)))
        .groupBy(xpEvents.userId),
    ]);
    const activeToday = new Set(active.map((row) => row.userId));
    for (const stat of stats) {
      if (isStreakAtRisk(stat.currentStreak, activeToday.has(stat.userId))) {
        result.push({ userId: stat.userId, streakDays: stat.currentStreak });
      }
    }
  }
  return result;
}

type WeeklySummary = {
  userId: string;
  xpGained: number;
  modulesRead: number;
  reviewsDone: number;
};

async function weeklySummaryEvents(
  now: Date,
  rows: readonly ProfileRow[],
): Promise<WeeklySummary[]> {
  const result: WeeklySummary[] = [];
  for (const [timezone, group] of groupByZone(rows)) {
    const { start, end } = localWeekWindow(now, timezone);
    const ids = group.map((row) => row.userId);
    const [xp, reads, reviews] = await Promise.all([
      db
        .select({ userId: xpEvents.userId, value: sql<number>`coalesce(sum(${xpEvents.amount}), 0)` })
        .from(xpEvents)
        .where(and(inArray(xpEvents.userId, ids), gte(xpEvents.createdAt, start), lt(xpEvents.createdAt, end)))
        .groupBy(xpEvents.userId),
      db
        .select({ userId: moduleProgress.userId, value: sql<number>`count(*)` })
        .from(moduleProgress)
        .where(
          and(
            inArray(moduleProgress.userId, ids),
            eq(moduleProgress.status, 'read'),
            gte(moduleProgress.readAt, start),
            lt(moduleProgress.readAt, end),
          ),
        )
        .groupBy(moduleProgress.userId),
      db
        .select({ userId: cardStates.userId, value: sql<number>`count(*)` })
        .from(cardStates)
        .where(
          and(
            inArray(cardStates.userId, ids),
            isNotNull(cardStates.lastResult),
            gte(cardStates.updatedAt, start),
            lt(cardStates.updatedAt, end),
          ),
        )
        .groupBy(cardStates.userId),
    ]);
    const xpByUser = new Map(xp.map((row) => [row.userId, Number(row.value ?? 0)]));
    const readsByUser = new Map(reads.map((row) => [row.userId, Number(row.value ?? 0)]));
    const reviewsByUser = new Map(reviews.map((row) => [row.userId, Number(row.value ?? 0)]));
    for (const id of ids) {
      const summary = {
        xpGained: xpByUser.get(id) ?? 0,
        modulesRead: readsByUser.get(id) ?? 0,
        reviewsDone: reviewsByUser.get(id) ?? 0,
      };
      if (hasWeeklyActivity(summary)) result.push({ userId: id, ...summary });
    }
  }
  return result;
}

type RenewalRow = {
  userId: string;
  planCode: string;
  periodEnd: Date;
  daysLeft: 7 | 1;
};

async function renewalEvents(
  now: Date,
  rows: readonly ProfileRow[],
): Promise<RenewalRow[]> {
  if (!rows.length) return [];
  const timezoneByUser = new Map(rows.map((row) => [row.userId, row.timezone]));
  const maxEnd = new Date(now.getTime() + 9 * 86_400_000);
  const paid = await db
    .select({
      userId: subscriptions.userId,
      planCode: subscriptions.planCode,
      periodEnd: subscriptions.currentPeriodEnd,
    })
    .from(subscriptions)
    .where(
      and(
        inArray(subscriptions.userId, rows.map((row) => row.userId)),
        eq(subscriptions.status, 'active'),
        ne(subscriptions.planCode, 'free'),
        gte(subscriptions.currentPeriodEnd, now),
        lte(subscriptions.currentPeriodEnd, maxEnd),
      ),
    );
  const result: RenewalRow[] = [];
  for (const row of paid) {
    const daysLeft = renewalDaysLeft(row.periodEnd, now, timezoneByUser.get(row.userId));
    if (daysLeft) {
      result.push({
        userId: row.userId,
        planCode: row.planCode,
        periodEnd: row.periodEnd,
        daysLeft,
      });
    }
  }
  return result;
}

async function processBatch(now: Date, rows: readonly ProfileRow[]): Promise<number> {
  const review: ProfileRow[] = [];
  const streak: ProfileRow[] = [];
  const weekly: ProfileRow[] = [];
  const renewal: ProfileRow[] = [];
  const dateByUser = new Map<string, string>();

  for (const row of rows) {
    const clock = resolveLocalClock(now, row.timezone);
    dateByUser.set(row.userId, clock.date);
    const slot = slotFor(clock);
    if (slot.reviewDue) review.push(row);
    if (slot.streakRisk) streak.push(row);
    if (slot.weeklySummary) weekly.push(row);
    if (slot.renewalReminder) renewal.push(row);
  }

  const [reviewEvents, streakEvents, weeklyEvents, renewalReminderEvents] = await Promise.all([
    review.length ? reviewDueEvents(now, review) : Promise.resolve([]),
    streak.length ? streakRiskEvents(now, streak) : Promise.resolve([]),
    weekly.length ? weeklySummaryEvents(now, weekly) : Promise.resolve([]),
    renewal.length ? renewalEvents(now, renewal) : Promise.resolve([]),
  ]);

  let notified = 0;
  for (const event of reviewEvents) {
    const localDate = dateByUser.get(event.userId)!;
    if (await emit(event.userId, { kind: 'review_due', localDate, dueCount: event.dueCount })) {
      notified += 1;
    }
  }
  for (const event of streakEvents) {
    const localDate = dateByUser.get(event.userId)!;
    if (
      await emit(event.userId, {
        kind: 'streak_risk',
        localDate,
        streakDays: event.streakDays,
      })
    ) {
      notified += 1;
    }
  }
  for (const event of weeklyEvents) {
    const weekEnding = dateByUser.get(event.userId)!;
    if (
      await emit(event.userId, {
        kind: 'weekly_summary',
        weekEnding,
        xpGained: event.xpGained,
        modulesRead: event.modulesRead,
        reviewsDone: event.reviewsDone,
      })
    ) {
      notified += 1;
    }
  }
  for (const event of renewalReminderEvents) {
    if (
      await emit(event.userId, {
        kind: 'renewal_reminder',
        daysLeft: event.daysLeft,
        periodEnd: event.periodEnd.toISOString(),
      })
    ) {
      notified += 1;
    }
  }
  return notified;
}

/**
 * Users are selected in keyset batches; each batch runs a handful of grouped
 * queries, never one query per user. Dedupe keys make retries safe.
 */
export async function runNotifySchedule(now: Date): Promise<{ processed: number; notified: number }> {
  let cursor: string | null = null;
  let processed = 0;
  let notified = 0;
  for (;;) {
    const rows = await listBatch(cursor);
    if (!rows.length) break;
    notified += await processBatch(now, rows);
    processed += rows.length;
    if (rows.length < PROFILE_BATCH) break;
    cursor = rows[rows.length - 1]!.userId;
  }
  return { processed, notified };
}

/**
 * E14-01: one hourly tick that fires the local-time emails.
 */
export const notifySchedule = inngest.createFunction(
  {
    id: 'notify-schedule',
    triggers: [{ cron: '0 * * * *' }],
    retries: 2,
    concurrency: { limit: 1 },
  },
  async ({ step }) => {
    const tick = await step.run('tick', () => new Date().toISOString());
    return step.run('run', () => runNotifySchedule(new Date(tick)));
  },
);
