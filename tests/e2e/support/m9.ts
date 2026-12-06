import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { E2E_BASE_URL, E2E_DATABASE_URL, E2E_PROVIDER_ORIGIN } from './config';
import type { Db } from './db';

/**
 * M9 e2e fixtures: Originals, notifications/email, and admin screens. The fake
 * provider stays loopback only. Every write is scoped to the fixture learner,
 * the fixture admin, or the throwaway second learner created by seed-m9.
 */

export const E2E_RESEND_API_KEY = 're-m9-e2e-fixture-only';
export const E2E_RESEND_BASE_URL = `${E2E_PROVIDER_ORIGIN}/resend`;
export const E2E_EMAIL_FROM = 'Unbookin E2E <e2e@unbookin.test>';
export const E2E_NOTIFY_UNSUBSCRIBE_SECRET = 'm9-e2e-unsubscribe-secret';
export const E2E_ADMIN_EMAIL = 'e2e-admin@example.test';

export const M9_AUTH_FILE_PATH = resolve(process.cwd(), 'tests', 'e2e', '.auth', 'm9.json');

export const M9_ORIGINAL_PRICE = 49_000;
export const M9_ADMIN_BYOK_PREFIX = 'fixture/m9-e2e-admin-';

export type M9ModuleFixture = {
  title: string;
  summary: string;
  estimatedMinutes: number;
  content: Record<string, unknown>;
};

export const M9_MODULES: M9ModuleFixture[] = [
  {
    title: 'Modul Contoh Satu',
    summary: 'Modul contoh gratis untuk pembaca yang belum membeli.',
    estimatedMinutes: 4,
    content: moduleContent('Ide besar modul contoh', 4),
  },
  {
    title: 'Modul Terkunci Dua',
    summary: 'Modul ini terbuka setelah pembelian atau upgrade.',
    estimatedMinutes: 5,
    content: moduleContent('Ide besar modul dua', 5),
  },
  {
    title: 'Modul Terkunci Tiga',
    summary: 'Modul terakhir dari Original uji.',
    estimatedMinutes: 6,
    content: moduleContent('Ide besar modul tiga', 6),
  },
];

function moduleContent(bigIdea: string, estimatedMinutes: number): Record<string, unknown> {
  return {
    bigIdea,
    whyItMatters: 'Latihan singkat untuk menguji akses modul Original.',
    layers: {
      eli5: 'Penjelasan sederhana untuk pengujian.',
      practitioner: [],
      expert: { assumptions: [], evidence: [], critiques: [], compareWith: [] },
    },
    conceptMap: { nodes: [], edges: [] },
    application: {
      caseStudy: { title: 'Studi kasus uji', situation: 'Situasi uji.', howToApply: [] },
      tools: [],
      actionThisWeek: {
        title: 'Langkah kecil minggu ini',
        steps: ['Baca satu modul'],
        doneWhen: 'Modul selesai dibaca.',
      },
      commonMistakes: [],
    },
    estimatedMinutes,
  };
}

export type M9NotificationFixture = {
  kind: string;
  dedupeKey: string;
  data: Record<string, string | number>;
  href: string;
  read: boolean;
};

/** Four unread rows for the bell plus one already-read row. */
export function m9NotificationFixtures(runId: string): M9NotificationFixture[] {
  return [
    {
      kind: 'review_due',
      dedupeKey: `review_due:${runId}-today`,
      data: { dueCount: 7 },
      href: '/review',
      read: false,
    },
    {
      kind: 'streak_risk',
      dedupeKey: `streak_risk:${runId}-today`,
      data: { streakDays: 4 },
      href: '/home',
      read: false,
    },
    {
      kind: 'weekly_summary',
      dedupeKey: `weekly_summary:${runId}-week`,
      data: { xpGained: 120, modulesRead: 6, reviewsDone: 9 },
      href: '/progress',
      read: false,
    },
    {
      kind: 'badge_earned',
      dedupeKey: `badge_earned:${runId}-first-module`,
      data: { badgeSlug: 'first-module' },
      href: '/progress',
      read: false,
    },
    {
      kind: 'renewal_reminder',
      dedupeKey: `renewal_reminder:${runId}-7`,
      data: { daysLeft: 7 },
      href: '/settings/langganan',
      read: true,
    },
  ];
}

export type M9Seed = {
  runId: string;
  adminEmail: string;
  adminUserId: string;
  adminSessionToken: string;
  secondUserId: string;
  secondSessionToken: string;
  secondEmail: string;
  interestId: string;
  interestSlug: string;
  interestName: string;
  publishedOriginalId: string;
  publishedSlug: string;
  publishedTitle: string;
  publishedUnbookId: string;
  publishedModules: { id: string; title: string; estimatedMinutes: number }[];
  draftOriginalId: string;
  draftSlug: string;
  draftTitle: string;
  draftUnbookId: string;
  notifyOffUnbookId: string;
  notifyOffUnbookTitle: string;
  notifyOnUnbookId: string;
  notifyOnUnbookTitle: string;
  takedownUnbookId: string;
  takedownTitle: string;
  takedownRequestId: string;
  byokModuleModelId: string;
  byokModuleModel: string;
  byokModuleLabel: string;
  byokMentorModelId: string;
  byokMentorModel: string;
  byokMentorLabel: string;
};

export function readM9Seed(): M9Seed {
  return JSON.parse(readFileSync(M9_AUTH_FILE_PATH, 'utf8')) as M9Seed;
}

export function learningEmail(runId: string): string {
  return `e2e-learning-${runId}@example.test`;
}

export type ResendEmail = {
  to: string[];
  subject: string;
  listUnsubscribe: string | null;
  unsubscribeUrl: string | null;
};

export type ProviderAuthDebug = {
  byokChats: number;
  platformChats: number;
  keyChecks: number;
  lastModel: string | null;
};

export async function resetResend(): Promise<void> {
  const response = await fetch(`${E2E_PROVIDER_ORIGIN}/debug/resend/reset`, { method: 'POST' });
  if (response.status !== 200) throw new Error(`resend reset failed: ${response.status}`);
}

export async function readResendEmails(): Promise<ResendEmail[]> {
  const response = await fetch(`${E2E_PROVIDER_ORIGIN}/debug/resend`);
  if (response.status !== 200) throw new Error(`resend debug failed: ${response.status}`);
  const body = (await response.json()) as { emails: ResendEmail[] };
  return body.emails;
}

export async function readProviderNativeDebug(): Promise<ProviderAuthDebug> {
  const response = await fetch(`${E2E_PROVIDER_ORIGIN}/debug/auth`);
  if (response.status !== 200) throw new Error(`provider debug failed: ${response.status}`);
  return (await response.json()) as ProviderAuthDebug;
}

export async function readProviderLastModel(): Promise<string | null> {
  return (await readProviderNativeDebug()).lastModel;
}

/** Delete only rows this learner may have created through the M9 flows. */
export async function resetLearnerM9(db: Db, userId: string, moduleIds: string[] = []): Promise<void> {
  await db`delete from original_purchases where user_id = ${userId}`;
  await db`delete from payments where user_id = ${userId} and kind = 'original'`;
  await db`delete from byok_model_prefs where user_id = ${userId}`;
  if (moduleIds.length > 0) {
    await db`delete from module_progress where user_id = ${userId} and module_id in ${db(moduleIds)}`;
  }
}

export type EmailPrefs = {
  emailReviewDue: boolean;
  emailStreakRisk: boolean;
  emailWeeklySummary: boolean;
  emailUnbookReady: boolean;
  emailRenewal: boolean;
};

export const ALL_EMAIL_PREFS: EmailPrefs = {
  emailReviewDue: true,
  emailStreakRisk: true,
  emailWeeklySummary: true,
  emailUnbookReady: true,
  emailRenewal: true,
};

export async function setEmailPrefs(db: Db, userId: string, prefs: EmailPrefs): Promise<void> {
  await db`
    insert into notification_prefs (
      user_id, email_review_due, email_streak_risk, email_weekly_summary,
      email_unbook_ready, email_renewal
    ) values (
      ${userId}, ${prefs.emailReviewDue}, ${prefs.emailStreakRisk}, ${prefs.emailWeeklySummary},
      ${prefs.emailUnbookReady}, ${prefs.emailRenewal}
    )
    on conflict (user_id) do update set
      email_review_due = excluded.email_review_due,
      email_streak_risk = excluded.email_streak_risk,
      email_weekly_summary = excluded.email_weekly_summary,
      email_unbook_ready = excluded.email_unbook_ready,
      email_renewal = excluded.email_renewal,
      updated_at = now()
  `;
}

export async function setEmailPrefField(
  db: Db,
  userId: string,
  field: keyof EmailPrefs,
  value: boolean,
): Promise<void> {
  const columns: Record<keyof EmailPrefs, string> = {
    emailReviewDue: 'email_review_due',
    emailStreakRisk: 'email_streak_risk',
    emailWeeklySummary: 'email_weekly_summary',
    emailUnbookReady: 'email_unbook_ready',
    emailRenewal: 'email_renewal',
  };
  const column = columns[field];
  await db`
    insert into notification_prefs (user_id) values (${userId})
    on conflict (user_id) do nothing
  `;
  await db.unsafe(`update notification_prefs set ${column} = $1, updated_at = now() where user_id = $2`, [
    value,
    userId,
  ]);
}

export async function readEmailPrefs(db: Db, userId: string): Promise<EmailPrefs> {
  const rows = await db<EmailPrefs[]>`
    select email_review_due as "emailReviewDue", email_streak_risk as "emailStreakRisk",
           email_weekly_summary as "emailWeeklySummary", email_unbook_ready as "emailUnbookReady",
           email_renewal as "emailRenewal"
    from notification_prefs where user_id = ${userId}
  `;
  return rows[0] ?? ALL_EMAIL_PREFS;
}

export async function resetNotifications(
  db: Db,
  userId: string,
  secondUserId: string,
  runId: string,
): Promise<void> {
  await db`delete from notifications where user_id = ${userId}`;
  const fixtures = m9NotificationFixtures(runId);
  for (const [index, item] of fixtures.entries()) {
    const createdAt = new Date(Date.now() - index * 60_000);
    await db`
      insert into notifications (user_id, kind, dedupe_key, data, href, read_at, created_at)
      values (
        ${userId}, ${item.kind}, ${item.dedupeKey}, ${JSON.stringify(item.data)}::jsonb,
        ${item.href}, ${item.read ? createdAt : null}, ${createdAt}
      )
      on conflict (user_id, kind, dedupe_key) do nothing
    `;
  }
  const foreignDedupe = `level_up:9:${runId}`;
  await db`
    insert into notifications (user_id, kind, dedupe_key, data, href, created_at)
    values (
      ${secondUserId}, 'level_up', ${foreignDedupe}, ${JSON.stringify({ level: 9 })}::jsonb,
      '/progress', now()
    )
    on conflict (user_id, kind, dedupe_key) do nothing
  `;
}

export async function readUnreadCount(db: Db, userId: string): Promise<number> {
  const rows = await db<{ count: number }[]>`
    select count(*)::int as count from notifications
    where user_id = ${userId} and read_at is null
  `;
  return Number(rows[0]?.count ?? 0);
}

export async function readNotificationByDedupe(
  db: Db,
  userId: string,
  kind: string,
  dedupeKey: string,
) {
  const rows = await db<
    { id: string; read_at: Date | null; email_status: string | null }[]
  >`
    select id, read_at, email_status
    from notifications
    where user_id = ${userId} and kind = ${kind} and dedupe_key = ${dedupeKey}
  `;
  return rows[0] ?? null;
}

export async function readNotificationKindCount(
  db: Db,
  userId: string,
  kind: string,
  dedupeKey: string,
): Promise<number> {
  const rows = await db<{ count: number }[]>`
    select count(*)::int as count from notifications
    where user_id = ${userId} and kind = ${kind} and dedupe_key = ${dedupeKey}
  `;
  return Number(rows[0]?.count ?? 0);
}

export async function resetAdminFixtures(db: Db, seed: M9Seed): Promise<void> {
  await db`update users set disabled_at = null where id = ${seed.secondUserId}`;
  await db`delete from sessions where user_id = ${seed.secondUserId}`;
  await db`
    insert into sessions (session_token, user_id, expires)
    values (${seed.secondSessionToken}, ${seed.secondUserId}, now() + interval '24 hours')
  `;
  await db`update unbooks set taken_down_at = null where id = ${seed.takedownUnbookId}`;
  await db`update takedown_requests set status = 'pending' where id = ${seed.takedownRequestId}`;
  await db`update originals set is_published = true where id = ${seed.publishedOriginalId}`;
  await db`update originals set is_published = false where id = ${seed.draftOriginalId}`;
  for (const [index, module] of seed.publishedModules.entries()) {
    const fixture = M9_MODULES[index];
    if (!fixture) continue;
    await db`
      update modules set title = ${fixture.title}, summary = ${fixture.summary},
        estimated_minutes = ${fixture.estimatedMinutes},
        content = ${JSON.stringify(fixture.content)}::jsonb
      where id = ${module.id}
    `;
  }
  await db`delete from byok_models where model like ${`${M9_ADMIN_BYOK_PREFIX}%`}`;
}

export async function readUserDisabledAt(db: Db, userId: string): Promise<Date | null> {
  const rows = await db<{ disabled_at: Date | null }[]>`
    select disabled_at from users where id = ${userId}
  `;
  return rows[0]?.disabled_at ?? null;
}

export async function readSessionCount(db: Db, userId: string): Promise<number> {
  const rows = await db<{ count: number }[]>`
    select count(*)::int as count from sessions where user_id = ${userId}
  `;
  return Number(rows[0]?.count ?? 0);
}

export async function readAuditCount(db: Db, action: string): Promise<number> {
  const rows = await db<{ count: number }[]>`
    select count(*)::int as count from audit_logs where action = ${action}
  `;
  return Number(rows[0]?.count ?? 0);
}

export async function readTakedownStatus(db: Db, requestId: string): Promise<string | null> {
  const rows = await db<{ status: string }[]>`
    select status from takedown_requests where id = ${requestId}
  `;
  return rows[0]?.status ?? null;
}

export async function readUnbookTakenDown(db: Db, unbookId: string): Promise<Date | null> {
  const rows = await db<{ taken_down_at: Date | null }[]>`
    select taken_down_at from unbooks where id = ${unbookId}
  `;
  return rows[0]?.taken_down_at ?? null;
}

export async function readOriginalPublished(db: Db, originalId: string): Promise<boolean> {
  const rows = await db<{ is_published: boolean }[]>`
    select is_published from originals where id = ${originalId}
  `;
  return Boolean(rows[0]?.is_published);
}

export async function readModuleEstimatedMinutes(
  db: Db,
  moduleId: string,
): Promise<number | null> {
  const rows = await db<{ estimated_minutes: number | null }[]>`
    select estimated_minutes from modules where id = ${moduleId}
  `;
  return rows[0]?.estimated_minutes ?? null;
}

export async function readByokModelPref(
  db: Db,
  userId: string,
  category: string,
): Promise<string | null> {
  const rows = await db<{ byok_model_id: string }[]>`
    select byok_model_id from byok_model_prefs
    where user_id = ${userId} and category = ${category}
  `;
  return rows[0]?.byok_model_id ?? null;
}

export async function readByokModelById(db: Db, id: string) {
  const rows = await db<{ id: string; model: string; label: string; category: string }[]>`
    select id, model, label, category from byok_models where id = ${id}
  `;
  return rows[0] ?? null;
}

export async function readByokModelByModel(db: Db, model: string) {
  const rows = await db<{ id: string; model: string; label: string; category: string }[]>`
    select id, model, label, category from byok_models where model = ${model}
  `;
  return rows[0] ?? null;
}

export async function readOriginalPayment(
  db: Db,
  userId: string,
  orderId: string,
) {
  const rows = await db<
    {
      kind: string;
      ref_id: string | null;
      amount_idr: number;
      status: string;
      paid_at: Date | null;
    }[]
  >`
    select kind, ref_id, amount_idr, midtrans_status as status, paid_at
    from payments
    where user_id = ${userId} and midtrans_order_id = ${orderId}
  `;
  return rows[0] ?? null;
}

export async function readOriginalPurchaseCount(
  db: Db,
  userId: string,
  originalId: string,
): Promise<number> {
  const rows = await db<{ count: number }[]>`
    select count(*)::int as count from original_purchases
    where user_id = ${userId} and original_id = ${originalId}
  `;
  return Number(rows[0]?.count ?? 0);
}

/** Run the real `notify()` path in a child process with the fixture env. */
export function triggerUnbookReadyNotification(unbookId: string): void {
  const result = spawnSync(
    'pnpm',
    [
      'exec',
      'tsx',
      '--conditions=react-server',
      'scripts/dev/seed-m9.ts',
      '--notify-unbook-ready',
      unbookId,
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_URL: E2E_DATABASE_URL,
        NEXT_PUBLIC_APP_URL: E2E_BASE_URL,
        RESEND_API_KEY: E2E_RESEND_API_KEY,
        RESEND_BASE_URL: E2E_RESEND_BASE_URL,
        EMAIL_FROM: E2E_EMAIL_FROM,
        NOTIFY_UNSUBSCRIBE_SECRET: E2E_NOTIFY_UNSUBSCRIBE_SECRET,
      },
      shell: true,
      encoding: 'utf8',
    },
  );
  if (result.status !== 0) {
    throw new Error(
      `notify(seed-m9) failed with exit code ${result.status}: ${result.stderr ?? ''}`,
    );
  }
}
