import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  hasWeeklyActivity,
  isStreakAtRisk,
  localClock,
  localDayBounds,
  localWeekWindow,
  meetsReviewThreshold,
  renewalDaysLeft,
  resolveLocalClock,
  scheduleSlot,
  slotFor,
} from '@/lib/notify/schedule';

const at = (iso: string) => new Date(iso);

describe('local clock across zones', () => {
  it('reads 07:00 in Asia/Jakarta, Asia/Makassar and Asia/Jayapura', () => {
    expect(localClock(at('2026-11-20T00:00:00Z'), 'Asia/Jakarta')).toMatchObject({
      date: '2026-11-20',
      hour: 7,
      weekday: 'Fri',
    });
    expect(localClock(at('2026-11-19T23:00:00Z'), 'Asia/Makassar').hour).toBe(7);
    expect(localClock(at('2026-11-19T22:00:00Z'), 'Asia/Jayapura').hour).toBe(7);
  });

  it('falls back to Asia/Jakarta for an invalid zone', () => {
    expect(resolveLocalClock(at('2026-11-20T00:00:00Z'), 'Not/AZone').hour).toBe(7);
    expect(resolveLocalClock(at('2026-11-20T00:00:00Z'), null).hour).toBe(7);
  });

  it('marks the 07:00 review slot only', () => {
    expect(slotFor(localClock(at('2026-11-20T00:00:00Z'), 'Asia/Jakarta'))).toEqual({
      reviewDue: true,
      streakRisk: false,
      weeklySummary: false,
      renewalReminder: false,
    });
  });

  it('marks 19:00 streak and 09:00 renewal slots', () => {
    const evening = localClock(at('2026-11-20T12:00:00Z'), 'Asia/Jakarta');
    expect(evening.hour).toBe(19);
    expect(slotFor(evening).streakRisk).toBe(true);
    const morning = localClock(at('2026-11-20T02:00:00Z'), 'Asia/Jakarta');
    expect(slotFor(morning).renewalReminder).toBe(true);
  });

  it('marks Sunday 20:00 local as the weekly summary slot', () => {
    const sunday = at('2026-11-22T13:00:00Z');
    expect(localClock(sunday, 'Asia/Jakarta')).toMatchObject({ weekday: 'Sun', hour: 20 });
    expect(scheduleSlot(sunday, 'Asia/Jakarta').slot.weeklySummary).toBe(true);
    expect(scheduleSlot(at('2026-11-23T13:00:00Z'), 'Asia/Jakarta').slot.weeklySummary).toBe(false);
  });
});

describe('thresholds and windows', () => {
  it('requires at least five due cards', () => {
    expect(meetsReviewThreshold(4)).toBe(false);
    expect(meetsReviewThreshold(5)).toBe(true);
    expect(meetsReviewThreshold(9)).toBe(true);
  });

  it('treats a streak as at risk only when it exists and today is inactive', () => {
    expect(isStreakAtRisk(0, false)).toBe(false);
    expect(isStreakAtRisk(1, true)).toBe(false);
    expect(isStreakAtRisk(1, false)).toBe(true);
    expect(isStreakAtRisk(12, false)).toBe(true);
  });

  it('skips a weekly summary with no activity', () => {
    expect(hasWeeklyActivity({ xpGained: 0, modulesRead: 0, reviewsDone: 0 })).toBe(false);
    expect(hasWeeklyActivity({ xpGained: 0, modulesRead: 0, reviewsDone: 1 })).toBe(true);
  });

  it('computes local day and week boundaries per zone', () => {
    const now = at('2026-11-20T00:00:00Z');
    const { dayStart, nextDayStart } = localDayBounds(now, 'Asia/Jakarta');
    expect(dayStart.toISOString()).toBe('2026-11-19T17:00:00.000Z');
    expect(nextDayStart.toISOString()).toBe('2026-11-20T17:00:00.000Z');
    const week = localWeekWindow(now, 'Asia/Jakarta');
    expect(week.start.toISOString()).toBe('2026-11-13T17:00:00.000Z');
    expect(week.end.toISOString()).toBe('2026-11-20T17:00:00.000Z');
  });
});

describe('renewal reminders', () => {
  const now = at('2026-11-20T03:00:00Z'); // 10:00 Asia/Jakarta

  it('returns 7 and 1 for local dates exactly 7/1 days away', () => {
    expect(renewalDaysLeft(at('2026-11-27T10:00:00Z'), now, 'Asia/Jakarta')).toBe(7);
    expect(renewalDaysLeft(at('2026-11-21T05:00:00Z'), now, 'Asia/Jakarta')).toBe(1);
  });

  it('ignores other day counts, past dates and invalid input', () => {
    expect(renewalDaysLeft(at('2026-11-25T10:00:00Z'), now, 'Asia/Jakarta')).toBeNull();
    expect(renewalDaysLeft(at('2026-11-19T10:00:00Z'), now, 'Asia/Jakarta')).toBeNull();
    expect(renewalDaysLeft(new Date('nope'), now, 'Asia/Jakarta')).toBeNull();
  });

  it('compares local dates, not UTC instants', () => {
    // 2026-11-27 23:30 UTC is already 2026-11-28 in Jakarta.
    expect(renewalDaysLeft(at('2026-11-27T23:30:00Z'), now, 'Asia/Jakarta')).toBeNull();
    expect(renewalDaysLeft(at('2026-11-27T16:30:00Z'), now, 'Asia/Jakarta')).toBe(7);
  });
});
