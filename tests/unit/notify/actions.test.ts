import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  requireUser: vi.fn(),
  updateReturning: [] as Array<{ id: string }>,
  prefsRow: {
    emailReviewDue: true,
    emailStreakRisk: true,
    emailWeeklySummary: true,
    emailUnbookReady: true,
    emailRenewal: true,
  },
  updateCalls: 0,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth/session', () => ({ requireUser: h.requireUser }));
vi.mock('@/db', () => ({
  db: {
    update() {
      h.updateCalls += 1;
      return {
        set() {
          return {
            where() {
              return { returning: async () => h.updateReturning };
            },
          };
        },
      };
    },
    insert() {
      return {
        values() {
          return { onConflictDoUpdate: () => ({ returning: async () => [] }) };
        },
      };
    },
    select() {
      return {
        from() {
          return { where: () => ({ limit: async () => [h.prefsRow] }) };
        },
      };
    },
  },
}));

import { markRead, updateNotificationPrefs } from '@/lib/notify/actions';

const USER = '8f9e3f1e-5d2a-4c6e-9b4d-1a2b3c4d5e6f';
const OTHER_NOTIFICATION = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

beforeEach(() => {
  vi.clearAllMocks();
  h.requireUser.mockResolvedValue({ id: USER });
  h.updateReturning = [];
  h.updateCalls = 0;
});

describe('notification actions', () => {
  it("rejects another user's notification id", async () => {
    const result = await markRead({ id: OTHER_NOTIFICATION });
    expect(result).toEqual({ ok: false, error: 'notFound' });
    expect(h.requireUser).toHaveBeenCalledWith('/home');
  });

  it("marks the caller's notification read", async () => {
    h.updateReturning = [{ id: OTHER_NOTIFICATION }];
    expect(await markRead({ id: OTHER_NOTIFICATION })).toEqual({ ok: true });
  });

  it('rejects invalid input before touching the database', async () => {
    expect(await markRead({ id: 'nope' })).toEqual({ ok: false, error: 'invalidInput' });
    expect(h.updateCalls).toBe(0);
  });

  it('rejects an empty prefs update', async () => {
    expect(await updateNotificationPrefs({})).toEqual({ ok: false, error: 'invalidInput' });
  });

  it('updates a subset of prefs and returns the merged row', async () => {
    const result = await updateNotificationPrefs({ emailReviewDue: false });
    expect(result).toMatchObject({ ok: true, data: { emailReviewDue: true } });
  });
});
