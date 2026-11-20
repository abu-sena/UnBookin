import type { EmailKind, NotificationEvent } from './types';

/** Dedupe keys are stable per (user, kind); re-runs and retries never notify twice. */
export function dedupeKeyFor(event: NotificationEvent): string {
  switch (event.kind) {
    case 'unbook_ready':
      return `unbook_ready:${event.unbookId}`;
    case 'review_due':
      return `review_due:${event.localDate}`;
    case 'streak_risk':
      return `streak_risk:${event.localDate}`;
    case 'weekly_summary':
      return `weekly_summary:${event.weekEnding}`;
    case 'renewal_reminder':
      return `renewal_reminder:${event.periodEnd}:${event.daysLeft}`;
    case 'badge_earned':
      return `badge_earned:${event.badgeSlug}`;
    case 'level_up':
      return `level_up:${event.level}`;
  }
}

/** In-app destination. Only paths are stored; the app URL is added when rendering. */
export function hrefFor(event: NotificationEvent): string {
  switch (event.kind) {
    case 'unbook_ready':
      return `/unbook/${event.unbookId}`;
    case 'review_due':
      return '/review';
    case 'streak_risk':
      return '/home';
    case 'weekly_summary':
      return '/progress';
    case 'renewal_reminder':
      return '/settings/langganan';
    case 'badge_earned':
      return '/progress';
    case 'level_up':
      return '/progress';
  }
}

/**
 * `notifications.data` holds ids and numbers only (contract comment). Dates live
 * in the dedupe key; visible copy always comes from `messages/id.json`.
 */
export function dataFor(event: NotificationEvent): Record<string, string | number> {
  switch (event.kind) {
    case 'unbook_ready':
      return { unbookId: event.unbookId };
    case 'review_due':
      return { dueCount: event.dueCount };
    case 'streak_risk':
      return { streakDays: event.streakDays };
    case 'weekly_summary':
      return {
        xpGained: event.xpGained,
        modulesRead: event.modulesRead,
        reviewsDone: event.reviewsDone,
      };
    case 'renewal_reminder':
      return { daysLeft: event.daysLeft };
    case 'badge_earned':
      return { badgeSlug: event.badgeSlug };
    case 'level_up':
      return { level: event.level };
  }
}

export function isEmailKind(kind: NotificationEvent['kind']): kind is EmailKind {
  return (
    kind === 'unbook_ready' ||
    kind === 'review_due' ||
    kind === 'streak_risk' ||
    kind === 'weekly_summary' ||
    kind === 'renewal_reminder'
  );
}

export function isEmailEvent(
  event: NotificationEvent,
): event is NotificationEvent & { kind: EmailKind } {
  return isEmailKind(event.kind);
}
