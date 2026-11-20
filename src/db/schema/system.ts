import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { users } from './auth';
import { identity } from './common';
import { byokConnection, byokModelCategory, byokProvider } from './enums';
import { interests } from './interests';

export const byokKeys = pgTable('byok_keys', {
  ...identity(),
  userId: uuid()
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  provider: byokProvider().notNull().default('openrouter'),
  encryptedKey: text().notNull(),
  iv: text().notNull(),
  authTag: text().notNull(),
  keyVersion: integer().notNull().default(1),
  last4: text().notNull(),
  connectedVia: byokConnection().notNull(),
  verifiedAt: timestamp({ withTimezone: true }),
  revokedAt: timestamp({ withTimezone: true }),
});
export const aiTaskConfigs = pgTable('ai_task_configs', {
  ...identity(),
  task: text().notNull().unique(),
  model: text().notNull(),
  fallbackModel: text(),
  temperature: real().notNull().default(0.7),
  maxOutputTokens: integer().notNull(),
  isActive: boolean().notNull().default(true),
});
export const aiCalls = pgTable(
  'ai_calls',
  {
    ...identity(),
    // Kept after account deletion (set null) so AI cost history survives; holds no user content.
    userId: uuid().references(() => users.id, { onDelete: 'set null' }),
    task: text().notNull(),
    model: text().notNull(),
    byok: boolean().notNull().default(false),
    inputTokens: integer(),
    outputTokens: integer(),
    costUsd: numeric({ precision: 12, scale: 6 }),
    latencyMs: integer(),
    status: text().notNull(),
    error: text(),
    promptVersion: text(),
  },
  (t) => [
    index('ai_calls_user_id_idx').on(t.userId),
    index('ai_calls_task_idx').on(t.task),
    index('ai_calls_status_idx').on(t.status),
  ],
);
export const waitlist = pgTable(
  'waitlist',
  {
    ...identity(),
    email: text().notNull().unique(),
    interestSlug: text().references(() => interests.slug, { onDelete: 'set null' }),
    priceVariant: text(),
    referralCode: text().notNull().unique(),
    referredBy: uuid().references((): AnyPgColumn => waitlist.id, { onDelete: 'set null' }),
    sourceUtm: text(),
  },
  (t) => [
    index('waitlist_interest_slug_idx').on(t.interestSlug),
    index('waitlist_referred_by_idx').on(t.referredBy),
  ],
);
export const takedownRequests = pgTable(
  'takedown_requests',
  {
    ...identity(),
    reporterName: text().notNull(),
    reporterEmail: text().notNull(),
    workTitle: text().notNull(),
    description: text().notNull(),
    targetRef: text().notNull(),
    status: text().notNull().default('pending'),
  },
  (t) => [index('takedown_requests_status_idx').on(t.status)],
);
export const notificationPrefs = pgTable('notification_prefs', {
  ...identity(),
  userId: uuid()
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  emailReviewDue: boolean().notNull().default(true),
  emailStreakRisk: boolean().notNull().default(true),
  emailWeeklySummary: boolean().notNull().default(true),
  emailUnbookReady: boolean().notNull().default(true),
  emailRenewal: boolean().notNull().default(true),
  pushEnabled: boolean().notNull().default(false),
});
/**
 * E14-02 in-app notifications (bell). `kind` is validated in `lib/notify`; `data` holds ids and
 * numbers only (never user content), and copy is rendered from `messages/id.json`.
 * `(user_id, kind, dedupe_key)` is unique so a scheduled job can never notify twice.
 */
export const notifications = pgTable(
  'notifications',
  {
    ...identity(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text().notNull(),
    dedupeKey: text().notNull(),
    data: jsonb().$type<Record<string, string | number | boolean | null>>().notNull().default({}),
    href: text(),
    readAt: timestamp({ withTimezone: true }),
    /** `sent`, `skipped` (pref off / email not configured) or `failed`; null when no email applies. */
    emailStatus: text(),
  },
  (t) => [
    uniqueIndex('notifications_user_kind_dedupe_idx').on(t.userId, t.kind, t.dedupeKey),
    index('notifications_user_read_idx').on(t.userId, t.readAt),
    index('notifications_user_created_idx').on(t.userId, t.createdAt),
  ],
);
/** E12 AC5 / E16-03: models an admin allows BYOK users to pick, per category. */
export const byokModels = pgTable(
  'byok_models',
  {
    ...identity(),
    category: byokModelCategory().notNull(),
    model: text().notNull(),
    label: text().notNull(),
    isActive: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [uniqueIndex('byok_models_category_model_idx').on(t.category, t.model)],
);
/** A BYOK user's pick per category; falls back to `ai_task_configs` when absent or inactive. */
export const byokModelPrefs = pgTable(
  'byok_model_prefs',
  {
    ...identity(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: byokModelCategory().notNull(),
    byokModelId: uuid()
      .notNull()
      .references(() => byokModels.id, { onDelete: 'cascade' }),
  },
  (t) => [
    uniqueIndex('byok_model_prefs_user_category_idx').on(t.userId, t.category),
    index('byok_model_prefs_model_idx').on(t.byokModelId),
  ],
);
export const auditLogs = pgTable(
  'audit_logs',
  {
    ...identity(),
    // Audit trail outlives the actor's account.
    actorId: uuid().references(() => users.id, { onDelete: 'set null' }),
    action: text().notNull(),
    targetType: text().notNull(),
    targetId: uuid(),
    meta: jsonb().$type<Record<string, unknown>>(),
  },
  (t) => [
    index('audit_logs_actor_id_idx').on(t.actorId),
    index('audit_logs_target_idx').on(t.targetType, t.targetId),
    index('audit_logs_action_idx').on(t.action),
  ],
);
export type ByokKey = typeof byokKeys.$inferSelect;
export type NewByokKey = typeof byokKeys.$inferInsert;
export type AiTaskConfig = typeof aiTaskConfigs.$inferSelect;
export type NewAiTaskConfig = typeof aiTaskConfigs.$inferInsert;
export type AiCall = typeof aiCalls.$inferSelect;
export type NewAiCall = typeof aiCalls.$inferInsert;
export type Waitlist = typeof waitlist.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
export type ByokModel = typeof byokModels.$inferSelect;
export type ByokModelPref = typeof byokModelPrefs.$inferSelect;
export type NewWaitlist = typeof waitlist.$inferInsert;
export type TakedownRequest = typeof takedownRequests.$inferSelect;
export type NewTakedownRequest = typeof takedownRequests.$inferInsert;
export type NotificationPrefs = typeof notificationPrefs.$inferSelect;
export type NewNotificationPrefs = typeof notificationPrefs.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
