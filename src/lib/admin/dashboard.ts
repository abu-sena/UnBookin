import 'server-only';
import { and, countDistinct, eq, gt, gte, isNotNull, lte, ne, or, sum } from 'drizzle-orm';
import { db } from '@/db';
import { aiCalls, payments, subscriptions, unbooks, users, xpEvents } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/session';

/** E16-01: the numbers an admin checks first. UTC boundaries keep them deterministic. */
export type AdminDashboard = {
  newUsersToday: number;
  newUsers7d: number;
  dau: number;
  wau: number;
  unbooksToday: number;
  unbooksThisMonth: number;
  activePaidSubscribers: number;
  revenueThisMonthIdr: number;
  aiCostTodayUsd: number;
  aiCostThisMonthUsd: number;
  avgAiCostPerReadyUnbookUsd: number;
};

export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function startOfUtcMonth(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

function toInt(value: unknown): number {
  return Math.max(0, Number(value ?? 0));
}

function toUsd(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function paidPredicate() {
  return or(eq(payments.midtransStatus, 'paid'), isNotNull(payments.paidAt));
}

/**
 * One batch of aggregate queries; no row-by-row loops. Revenue and AI cost are
 * read from `payments` and `ai_calls` exactly as the M9 plan decided.
 */
export async function getAdminDashboard(at?: Date): Promise<AdminDashboard> {
  // Auth first: it reads the request, so the clock below is never read during prerender.
  await requireAdmin('/admin');
  const now = at ?? new Date();

  const dayStart = startOfUtcDay(now);
  const monthStart = startOfUtcMonth(now);
  const weekStart = daysBefore(now, 7);

  const [
    newUsersTodayRows,
    newUsers7dRows,
    dauRows,
    wauRows,
    unbooksTodayRows,
    unbooksMonthRows,
    paidSubscriberRows,
    revenueRows,
    aiTodayRows,
    aiMonthRows,
    readyUnbooksMonthRows,
  ] = await Promise.all([
    db.select({ value: countDistinct(users.id) }).from(users).where(gte(users.createdAt, dayStart)),
    db.select({ value: countDistinct(users.id) }).from(users).where(gte(users.createdAt, weekStart)),
    db
      .select({ value: countDistinct(xpEvents.userId) })
      .from(xpEvents)
      .where(gte(xpEvents.createdAt, dayStart)),
    db
      .select({ value: countDistinct(xpEvents.userId) })
      .from(xpEvents)
      .where(gte(xpEvents.createdAt, weekStart)),
    db
      .select({ value: countDistinct(unbooks.id) })
      .from(unbooks)
      .where(gte(unbooks.createdAt, dayStart)),
    db
      .select({ value: countDistinct(unbooks.id) })
      .from(unbooks)
      .where(gte(unbooks.createdAt, monthStart)),
    db
      .select({ value: countDistinct(subscriptions.userId) })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.status, 'active'),
          ne(subscriptions.planCode, 'free'),
          lte(subscriptions.currentPeriodStart, now),
          gt(subscriptions.currentPeriodEnd, now),
        ),
      ),
    db
      .select({ value: sum(payments.amountIdr) })
      .from(payments)
      .where(and(paidPredicate(), gte(payments.paidAt, monthStart))),
    db
      .select({ value: sum(aiCalls.costUsd) })
      .from(aiCalls)
      .where(gte(aiCalls.createdAt, dayStart)),
    db
      .select({ value: sum(aiCalls.costUsd) })
      .from(aiCalls)
      .where(gte(aiCalls.createdAt, monthStart)),
    db
      .select({ value: countDistinct(unbooks.id) })
      .from(unbooks)
      .where(and(gte(unbooks.createdAt, monthStart), eq(unbooks.status, 'ready'))),
  ]);

  const unbooksThisMonth = toInt(unbooksMonthRows[0]?.value);
  const readyUnbooksMonth = toInt(readyUnbooksMonthRows[0]?.value);
  const aiCostThisMonthUsd = toUsd(aiMonthRows[0]?.value);
  const avgAiCostPerReadyUnbookUsd =
    readyUnbooksMonth === 0
      ? 0
      : Math.round((aiCostThisMonthUsd / readyUnbooksMonth) * 1_000_000) / 1_000_000;

  return {
    newUsersToday: toInt(newUsersTodayRows[0]?.value),
    newUsers7d: toInt(newUsers7dRows[0]?.value),
    dau: toInt(dauRows[0]?.value),
    wau: toInt(wauRows[0]?.value),
    unbooksToday: toInt(unbooksTodayRows[0]?.value),
    unbooksThisMonth,
    activePaidSubscribers: toInt(paidSubscriberRows[0]?.value),
    revenueThisMonthIdr: toInt(revenueRows[0]?.value),
    aiCostTodayUsd: toUsd(aiTodayRows[0]?.value),
    aiCostThisMonthUsd,
    avgAiCostPerReadyUnbookUsd,
  };
}
