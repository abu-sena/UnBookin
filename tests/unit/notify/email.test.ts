import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { format, notificationCopy, notificationVars } from '@/lib/notify/copy';
import { buildNotificationEmail, escapeHtml } from '@/lib/notify/email';

const USER = '8f9e3f1e-5d2a-4c6e-9b4d-1a2b3c4d5e6f';
const APP = 'https://unbookin.com';
const SECRET = 'test-secret';

describe('copy helpers', () => {
  it('substitutes known placeholders and leaves unknown ones', () => {
    expect(format('Ada {count} kartu, {unknown}', { count: 5 })).toBe('Ada 5 kartu, {unknown}');
  });

  it('builds vars from the validated event only', () => {
    expect(notificationVars({ kind: 'review_due', localDate: '2026-11-20', dueCount: 6 })).toEqual({
      dueCount: 6,
    });
    expect(notificationCopy('level_up').title).toContain('{level}');
  });
});

describe('email rendering', () => {
  it('escapes HTML in the Unbook title', () => {
    const email = buildNotificationEmail({
      event: { kind: 'unbook_ready', unbookId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d' },
      userId: USER,
      href: '/unbook/a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
      vars: { title: '<script>alert("x") & \'y\'</script>' },
      appUrl: APP,
      secret: SECRET,
    })!;
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&amp;');
    expect(email.html).toContain('&quot;');
    expect(email.html).toContain('&#39;');
  });

  it('adds one CTA, an unsubscribe link and no raw user content for count kinds', () => {
    const email = buildNotificationEmail({
      event: { kind: 'review_due', localDate: '2026-11-20', dueCount: 6 },
      userId: USER,
      href: '/review',
      vars: { dueCount: 6 },
      appUrl: APP,
      secret: SECRET,
    })!;
    expect(email.subject).toContain('6');
    expect(email.text).toContain(`${APP}/review`);
    expect(email.text).toContain('/api/notifications/unsubscribe?token=');
    expect(email.html.match(/href="/g)?.length).toBe(3);
  });

  it('omits the unsubscribe link when no secret is configured', () => {
    const email = buildNotificationEmail({
      event: { kind: 'streak_risk', localDate: '2026-11-20', streakDays: 4 },
      userId: USER,
      href: '/home',
      vars: { streakDays: 4 },
      appUrl: APP,
      secret: '',
    })!;
    expect(email.text).not.toContain('/api/notifications/unsubscribe');
    expect(email.html).not.toContain('/api/notifications/unsubscribe');
  });

  it('escapes the shared helper', () => {
    expect(escapeHtml('&<>"\'')).toBe('&amp;&lt;&gt;&quot;&#39;');
  });
});
