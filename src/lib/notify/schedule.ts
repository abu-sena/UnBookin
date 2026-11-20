import { resolveTimeZone } from '@/lib/billing/source-quota';
import { localDate, startOfLocalDay } from '@/lib/learning/leitner';

export const REVIEW_DUE_HOUR = 7;
export const STREAK_RISK_HOUR = 19;
export const WEEKLY_SUMMARY_HOUR = 20;
export const RENEWAL_REMINDER_HOUR = 9;
export const REVIEW_DUE_THRESHOLD = 5;
export const RENEWAL_REMINDER_DAYS = [7, 1] as const;

export type LocalClock = {
  /** `YYYY-MM-DD` in the user's zone. */
  date: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** Short English weekday, e.g. `Sun`. */
  weekday: string;
};

export type ScheduleSlot = {
  reviewDue: boolean;
  streakRisk: boolean;
  weeklySummary: boolean;
  renewalReminder: boolean;
};

function assertNow(now: Date): void {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error('invalidDate');
}

/** Calendar fields in a specific IANA zone. */
export function localClock(now: Date, timeZone: string): LocalClock {
  assertNow(now);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';
  const year = Number(value('year'));
  const month = Number(value('month'));
  const day = Number(value('day'));
  return {
    date: `${value('year')}-${value('month')}-${value('day')}`,
    year,
    month,
    day,
    hour: Number(value('hour')),
    minute: Number(value('minute')),
    weekday: value('weekday'),
  };
}

/** Invalid/missing time zones fall back to Asia/Jakarta. */
export function resolveLocalClock(now: Date, timeZone: string | null | undefined): LocalClock {
  return localClock(now, resolveTimeZone(timeZone));
}

export function slotFor(clock: LocalClock): ScheduleSlot {
  return {
    reviewDue: clock.hour === REVIEW_DUE_HOUR,
    streakRisk: clock.hour === STREAK_RISK_HOUR,
    weeklySummary: clock.weekday === 'Sun' && clock.hour === WEEKLY_SUMMARY_HOUR,
    renewalReminder: clock.hour === RENEWAL_REMINDER_HOUR,
  };
}

export function scheduleSlot(
  now: Date,
  timeZone: string | null | undefined,
): { clock: LocalClock; slot: ScheduleSlot } {
  const clock = resolveLocalClock(now, timeZone);
  return { clock, slot: slotFor(clock) };
}

export function meetsReviewThreshold(dueCount: number): boolean {
  return Number.isFinite(dueCount) && dueCount >= REVIEW_DUE_THRESHOLD;
}

/** A streak is at risk when it exists and the user has not earned XP today. */
export function isStreakAtRisk(streakDays: number, activeToday: boolean): boolean {
  return Number.isFinite(streakDays) && streakDays >= 1 && !activeToday;
}

export function hasWeeklyActivity(summary: {
  xpGained: number;
  modulesRead: number;
  reviewsDone: number;
}): boolean {
  return summary.xpGained > 0 || summary.modulesRead > 0 || summary.reviewsDone > 0;
}

function daysBetweenDates(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = to.split('-').map(Number) as [number, number, number];
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
}

/** Whole local days until the subscription ends, or null when it is not 7/1 days away. */
export function renewalDaysLeft(
  periodEnd: Date,
  now: Date,
  timeZone: string | null | undefined,
): 7 | 1 | null {
  assertNow(now);
  if (!(periodEnd instanceof Date) || Number.isNaN(periodEnd.getTime())) return null;
  const zone = resolveTimeZone(timeZone);
  const days = daysBetweenDates(localDate(now, zone), localDate(periodEnd, zone));
  return days === 7 || days === 1 ? days : null;
}

export function localDayBounds(
  now: Date,
  timeZone: string | null | undefined,
): { dayStart: Date; nextDayStart: Date } {
  const zone = resolveTimeZone(timeZone);
  return {
    dayStart: startOfLocalDay(now, zone, 0),
    nextDayStart: startOfLocalDay(now, zone, 1),
  };
}

/** The last seven local days, ending with the current local day. */
export function localWeekWindow(
  now: Date,
  timeZone: string | null | undefined,
): { start: Date; end: Date } {
  const zone = resolveTimeZone(timeZone);
  return {
    start: startOfLocalDay(now, zone, -6),
    end: startOfLocalDay(now, zone, 1),
  };
}
