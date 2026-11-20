import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/db', () => ({ db: {} }));

import {
  createUnsubscribeToken,
  isUnsubscribeKind,
  unsubscribeUrl,
  verifyUnsubscribeToken,
} from '@/lib/notify/unsubscribe';

const SECRET = 'test-unsubscribe-secret';
const USER = '8f9e3f1e-5d2a-4c6e-9b4d-1a2b3c4d5e6f';
const OTHER = 'b2c3d4e5-6a7b-4c8d-9e0f-1a2b3c4d5e6f';

describe('unsubscribe tokens', () => {
  it('round-trips a valid user and kind', () => {
    const token = createUnsubscribeToken(USER, 'review_due', SECRET);
    expect(token).toBeTruthy();
    expect(verifyUnsubscribeToken(token, SECRET)).toEqual({ userId: USER, kind: 'review_due' });
  });

  it('supports the `all` kind and every email kind', () => {
    for (const kind of ['all', 'unbook_ready', 'review_due', 'streak_risk', 'weekly_summary', 'renewal_reminder'] as const) {
      const token = createUnsubscribeToken(USER, kind, SECRET)!;
      expect(verifyUnsubscribeToken(token, SECRET)).toEqual({ userId: USER, kind });
    }
  });

  it('rejects a forged signature', () => {
    const token = createUnsubscribeToken(USER, 'review_due', SECRET)!;
    const [payload, signature] = token.split('.');
    const flipped = `${payload}.${signature!.slice(0, -2)}${signature!.endsWith('AA') ? 'BB' : 'AA'}`;
    expect(verifyUnsubscribeToken(flipped, SECRET)).toBeNull();
  });

  it('rejects a token signed with a different secret', () => {
    const token = createUnsubscribeToken(USER, 'review_due', SECRET)!;
    expect(verifyUnsubscribeToken(token, 'other-secret')).toBeNull();
  });

  it('keeps the user identity bound: a token for A never verifies as B', () => {
    const token = createUnsubscribeToken(USER, 'review_due', SECRET)!;
    expect(verifyUnsubscribeToken(token, SECRET)?.userId).toBe(USER);
    expect(verifyUnsubscribeToken(token, SECRET)?.userId).not.toBe(OTHER);
  });

  it('keeps the kind bound: a review token cannot unsubscribe streak emails', () => {
    const token = createUnsubscribeToken(USER, 'review_due', SECRET)!;
    expect(verifyUnsubscribeToken(token, SECRET)?.kind).toBe('review_due');
    expect(verifyUnsubscribeToken(token, SECRET)?.kind).not.toBe('streak_risk');
  });

  it('returns null when the secret is missing or input is malformed', () => {
    expect(createUnsubscribeToken(USER, 'review_due', '')).toBeNull();
    expect(verifyUnsubscribeToken('garbage', SECRET)).toBeNull();
    expect(verifyUnsubscribeToken(null, SECRET)).toBeNull();
    expect(verifyUnsubscribeToken(createUnsubscribeToken('not-a-uuid', 'review_due', SECRET), SECRET)).toBeNull();
    expect(verifyUnsubscribeToken(createUnsubscribeToken(USER, 'not-a-kind' as never, SECRET), SECRET)).toBeNull();
  });

  it('recognizes allowed unsubscribe kinds only', () => {
    expect(isUnsubscribeKind('all')).toBe(true);
    expect(isUnsubscribeKind('review_due')).toBe(true);
    expect(isUnsubscribeKind('badge_earned')).toBe(false);
  });

  it('builds an absolute one-click URL only when configured', () => {
    const url = unsubscribeUrl('https://unbookin.com/', USER, 'all', SECRET);
    expect(url).toMatch(/^https:\/\/unbookin\.com\/api\/notifications\/unsubscribe\?token=/);
    expect(unsubscribeUrl(undefined, USER, 'all', SECRET)).toBeNull();
    expect(unsubscribeUrl('https://unbookin.com', USER, 'all', '')).toBeNull();
  });
});
