import messages from '@/messages/id.json';
import type { NotificationEvent } from './types';

export type NotificationCopy = {
  title: string;
  body: string;
  emailSubject: string;
  emailBody: string;
  cta: string;
};

const COPY = messages.notifications;

/** Visible copy for a kind, before placeholder substitution. */
export function notificationCopy(kind: NotificationEvent['kind']): NotificationCopy {
  return COPY[kind];
}

export type NotificationVars = Record<string, string | number>;

/** Placeholder values come from the validated event; only `unbook_ready` adds a title. */
export function notificationVars(
  event: NotificationEvent,
  extra: NotificationVars = {},
): NotificationVars {
  switch (event.kind) {
    case 'unbook_ready':
      return { title: extra.title ?? '', ...extra };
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

/** Replaces `{name}` tokens; unknown tokens are left untouched. */
export function format(template: string, vars: NotificationVars): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const value = vars[key];
    return value === undefined ? match : String(value);
  });
}
