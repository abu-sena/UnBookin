import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  state: {
    duplicate: false,
    user: { email: 'user@example.com', disabledAt: null as Date | null, deletedAt: null as Date | null },
    prefs: null as null | Record<string, boolean>,
    title: 'Buku Uji' as string | null,
    inserted: [] as Array<{ table: unknown; values: Record<string, unknown> }>,
    emailStatuses: [] as string[],
  },
  resendSend: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: h.resendSend };
  },
}));
vi.mock('@/db', async () => {
  const schema = await import('@/db/schema');
  const select = () => ({
    from(table: unknown) {
      const rows =
        table === schema.users
          ? h.state.user
            ? [h.state.user]
            : []
          : table === schema.notificationPrefs
            ? h.state.prefs
              ? [h.state.prefs]
              : []
            : table === schema.unbooks
              ? h.state.title
                ? [{ title: h.state.title }]
                : []
              : [];
      const builder: Record<string, unknown> = {
        innerJoin: () => builder,
        where: () => builder,
        orderBy: () => builder,
        groupBy: () => builder,
        limit: async () => rows,
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(rows).then(resolve),
      };
      return builder;
    },
  });
  return {
    db: {
      select,
      insert(table: unknown) {
        return {
          values(values: Record<string, unknown>) {
            h.state.inserted.push({ table, values });
            return {
              onConflictDoNothing() {
                return { returning: async () => (h.state.duplicate ? [] : [{ id: 'notification-1' }]) };
              },
              onConflictDoUpdate() {
                return { returning: async () => [{ id: 'prefs-1' }] };
              },
            };
          },
        };
      },
      update() {
        return {
          set(values: Record<string, unknown>) {
            if (typeof values.emailStatus === 'string') h.state.emailStatuses.push(values.emailStatus);
            return { where: async () => [] };
          },
        };
      },
    },
  };
});

import { notify } from '@/lib/notify';

const USER = '8f9e3f1e-5d2a-4c6e-9b4d-1a2b3c4d5e6f';
const UNBOOK = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const REVIEW = { kind: 'review_due' as const, localDate: '2026-11-20', dueCount: 6 };

beforeEach(() => {
  h.state.duplicate = false;
  h.state.user = { email: 'user@example.com', disabledAt: null, deletedAt: null };
  h.state.prefs = null;
  h.state.title = 'Buku Uji';
  h.state.inserted = [];
  h.state.emailStatuses = [];
  h.resendSend.mockReset();
  h.resendSend.mockResolvedValue({ error: null });
  process.env.NEXT_PUBLIC_APP_URL = 'https://unbookin.com';
  process.env.RESEND_API_KEY = 'test-key';
  process.env.EMAIL_FROM = 'Unbookin <halo@unbookin.com>';
  process.env.NOTIFY_UNSUBSCRIBE_SECRET = 'test-secret';
});

describe('notify', () => {
  it('returns duplicate on the second call and sends no second email', async () => {
    h.state.duplicate = true;
    expect(await notify(USER, REVIEW)).toEqual({ status: 'duplicate' });
    expect(h.resendSend).not.toHaveBeenCalled();
  });

  it('creates a row, stores only ids/numbers and sends one email', async () => {
    const result = await notify(USER, REVIEW);
    expect(result).toEqual({ status: 'created', notificationId: 'notification-1', email: 'sent' });
    expect(h.state.inserted[0]?.values).toMatchObject({
      userId: USER,
      kind: 'review_due',
      dedupeKey: 'review_due:2026-11-20',
      data: { dueCount: 6 },
      href: '/review',
    });
    expect(h.resendSend).toHaveBeenCalledOnce();
    expect(h.state.emailStatuses).toEqual(['sent']);
  });

  it('uses the unbook_ready dedupe key and fetches the title for the email', async () => {
    const result = await notify(USER, { kind: 'unbook_ready', unbookId: UNBOOK });
    expect(result).toMatchObject({ status: 'created', email: 'sent' });
    expect(h.state.inserted[0]?.values).toMatchObject({
      dedupeKey: `unbook_ready:${UNBOOK}`,
      data: { unbookId: UNBOOK },
      href: `/unbook/${UNBOOK}`,
    });
    const message = h.resendSend.mock.calls[0]?.[0] as { html: string };
    expect(message.html).toContain('Buku Uji');
  });

  it('skips email when the matching preference is off', async () => {
    h.state.prefs = {
      emailReviewDue: false,
      emailStreakRisk: true,
      emailWeeklySummary: true,
      emailUnbookReady: true,
      emailRenewal: true,
    };
    const result = await notify(USER, REVIEW);
    expect(result).toMatchObject({ status: 'created', email: 'skipped' });
    expect(h.resendSend).not.toHaveBeenCalled();
    expect(h.state.emailStatuses).toEqual(['skipped']);
  });

  it('skips email when Resend is not configured and makes no network call', async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    const result = await notify(USER, REVIEW);
    expect(result).toMatchObject({ status: 'created', email: 'skipped' });
    expect(h.resendSend).not.toHaveBeenCalled();
  });

  it('records failed (without throwing) when Resend returns an error', async () => {
    h.resendSend.mockResolvedValue({ error: { message: 'vendor down' } });
    const result = await notify(USER, REVIEW);
    expect(result).toMatchObject({ status: 'created', email: 'failed' });
    expect(h.state.emailStatuses).toEqual(['failed']);
  });

  it('records failed (without throwing) when Resend rejects', async () => {
    h.resendSend.mockRejectedValue(new Error('network'));
    const result = await notify(USER, REVIEW);
    expect(result).toMatchObject({ status: 'created', email: 'failed' });
  });

  it('skips email for a disabled or deleted user', async () => {
    h.state.user.disabledAt = new Date();
    expect(await notify(USER, REVIEW)).toMatchObject({ status: 'created', email: 'skipped' });
    h.state.user.disabledAt = null;
    h.state.user.deletedAt = new Date();
    expect(await notify(USER, REVIEW)).toMatchObject({ status: 'created', email: 'skipped' });
    expect(h.resendSend).not.toHaveBeenCalled();
  });

  it('stores in-app-only kinds without sending email', async () => {
    const result = await notify(USER, { kind: 'level_up', level: 3 });
    expect(result).toEqual({ status: 'created', notificationId: 'notification-1', email: 'none' });
    expect(h.state.inserted[0]?.values).toMatchObject({
      dedupeKey: 'level_up:3',
      data: { level: 3 },
      href: '/progress',
    });
    expect(h.resendSend).not.toHaveBeenCalled();
  });

  it('rejects an invalid event', async () => {
    await expect(notify(USER, { kind: 'level_up', level: 1 } as never)).rejects.toThrow(
      'invalidNotificationEvent',
    );
  });
});
