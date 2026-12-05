import { describe, expect, it } from 'vitest';
import messages from '@/messages/id.json';

const UI_KEYS = [
  'title',
  'pageDescription',
  'bellAria',
  'bellAriaCount',
  'empty',
  'emptyAction',
  'markAllRead',
  'seeAll',
  'loadMore',
  'loadingMore',
  'loadError',
  'retry',
  'unread',
  'unbookReadyBodyFallback',
  'devUiTitle',
  'devUiDescription',
  'bellStates',
  'itemStates',
  'settingsStates',
  'modelPickerStates',
];

const SETTINGS_KEYS = [
  'title',
  'description',
  'emailTitle',
  'alwaysNote',
  'kinds.unbookReady',
  'kinds.reviewDue',
  'kinds.streakRisk',
  'kinds.weeklySummary',
  'kinds.renewal',
  'saveError',
  'saving',
];

const MODEL_KEYS = [
  'title',
  'description',
  'category.module_writing',
  'category.mentor',
  'defaultOption',
  'empty',
  'notByokPlan',
  'connectKey',
  'saving',
  'saveError',
];

function read(namespace: object, path: string): unknown {
  return path.split('.').reduce<unknown>((node, part) => {
    if (node && typeof node === 'object') return (node as Record<string, unknown>)[part];
    return undefined;
  }, namespace);
}

function assertStrings(namespace: object, keys: string[]) {
  for (const key of keys) {
    const value = read(namespace, key);
    expect(typeof value, `${key} must be a message string`).toBe('string');
    expect(String(value).trim().length, `${key} must not be empty`).toBeGreaterThan(0);
  }
}

describe('notification messages', () => {
  it('has every notifications.ui key', () => {
    assertStrings(messages.notifications.ui, UI_KEYS);
  });

  it('has every notifications.settings key', () => {
    assertStrings(messages.notifications.settings, SETTINGS_KEYS);
  });

  it('has every byokSettings.models key', () => {
    assertStrings(messages.byokSettings.models, MODEL_KEYS);
  });

  it('keeps the existing per-kind copy the bell renders', () => {
    const kinds = [
      'unbook_ready',
      'review_due',
      'streak_risk',
      'weekly_summary',
      'renewal_reminder',
      'badge_earned',
      'level_up',
    ];
    assertStrings(
      messages.notifications,
      kinds.flatMap((kind) => [`${kind}.title`, `${kind}.body`]),
    );
  });
});
