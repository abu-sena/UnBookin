import 'server-only';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { z } from 'zod';
import { db } from '@/db';
import type * as schema from '@/db/schema';
import { auditLogs } from '@/db/schema';

type Database = PostgresJsDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
/** Pass the surrounding transaction so the audit row commits (or rolls back) with the change. */
export type AuditExecutor = Database | Transaction;

const metaValue = z.union([z.string().max(200), z.number(), z.boolean(), z.null()]);

const auditEntrySchema = z.strictObject({
  actorId: z.uuid(),
  /** `<area>.<verb>`, e.g. `user.disable`, `original.publish`, `unbook.take_down`. */
  action: z.string().regex(/^[a-z][a-z_]*\.[a-z][a-z_]*$/),
  targetType: z.string().regex(/^[a-z][a-z_]*$/),
  targetId: z.uuid().nullable(),
  /** Ids, codes and numbers only: never secrets, API keys, email bodies or user-written content. */
  meta: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/), metaValue).optional(),
});

export type AuditEntry = z.input<typeof auditEntrySchema>;

/**
 * E16: every admin action that changes data writes exactly one `audit_logs` row through here.
 * Contract for the M9 admin workers; do not write `audit_logs` anywhere else.
 */
export async function logAudit(entry: AuditEntry, executor: AuditExecutor = db): Promise<void> {
  const parsed = auditEntrySchema.parse(entry);
  await executor.insert(auditLogs).values({
    actorId: parsed.actorId,
    action: parsed.action,
    targetType: parsed.targetType,
    targetId: parsed.targetId,
    meta: parsed.meta ?? null,
  });
}
