import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { badges, domains, interests, missionTemplates, plans } from '@/db/schema';
import { requireAdmin } from '@/lib/auth/session';
import { PlanLimits } from '@/lib/billing/plan-limits';
import { BadgeRule } from '@/lib/game/badge-rules';
import { logAudit } from './audit';
import { AdminError } from './errors';

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const slugField = z.string().trim().min(1).max(80).regex(SLUG);

const interestCreate = z.strictObject({
  slug: slugField,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  icon: z.string().trim().max(80).nullable().optional(),
  colorToken: z.string().trim().min(1).max(50),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(100_000).default(0),
});

const interestUpdate = z.strictObject({
  id: z.uuid(),
  slug: slugField.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  icon: z.string().trim().max(80).nullable().optional(),
  colorToken: z.string().trim().min(1).max(50).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100_000).optional(),
});

const domainCreate = z.strictObject({
  interestId: z.uuid(),
  slug: slugField,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  sortOrder: z.number().int().min(0).max(100_000).default(0),
});

const domainUpdate = z.strictObject({
  id: z.uuid(),
  interestId: z.uuid().optional(),
  slug: slugField.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  sortOrder: z.number().int().min(0).max(100_000).optional(),
});

export type InterestRow = typeof interests.$inferSelect;
export type DomainRow = typeof domains.$inferSelect;

export async function listInterests(): Promise<InterestRow[]> {
  await requireAdmin('/admin/catalog');
  return db.select().from(interests).orderBy(asc(interests.sortOrder), asc(interests.name));
}

export async function createInterest(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = interestCreate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(interests)
      .values(parsed.data)
      .returning({ id: interests.id });
    if (!created) throw new AdminError('processingFailed');
    await logAudit(
      {
        actorId: actor.id,
        action: 'interest.create',
        targetType: 'interest',
        targetId: created.id,
        meta: { slug: parsed.data.slug },
      },
      tx,
    );
    return { id: created.id };
  });
}

export async function updateInterest(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = interestUpdate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { id, ...changes } = parsed.data;
  if (Object.keys(changes).length === 0) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(interests)
      .set(changes)
      .where(eq(interests.id, id))
      .returning({ id: interests.id });
    if (!updated) throw new AdminError('notFound');
    await logAudit(
      {
        actorId: actor.id,
        action: 'interest.update',
        targetType: 'interest',
        targetId: id,
        meta: { slug: changes.slug ?? null },
      },
      tx,
    );
    return { id };
  });
}

export async function listDomains(): Promise<DomainRow[]> {
  await requireAdmin('/admin/catalog');
  return db.select().from(domains).orderBy(asc(domains.interestId), asc(domains.sortOrder));
}

export async function createDomain(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = domainCreate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [created] = await tx.insert(domains).values(parsed.data).returning({ id: domains.id });
    if (!created) throw new AdminError('processingFailed');
    await logAudit(
      {
        actorId: actor.id,
        action: 'domain.create',
        targetType: 'domain',
        targetId: created.id,
        meta: { slug: parsed.data.slug, interestId: parsed.data.interestId },
      },
      tx,
    );
    return { id: created.id };
  });
}

export async function updateDomain(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = domainUpdate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { id, ...changes } = parsed.data;
  if (Object.keys(changes).length === 0) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(domains)
      .set(changes)
      .where(eq(domains.id, id))
      .returning({ id: domains.id });
    if (!updated) throw new AdminError('notFound');
    await logAudit(
      {
        actorId: actor.id,
        action: 'domain.update',
        targetType: 'domain',
        targetId: id,
        meta: { slug: changes.slug ?? null },
      },
      tx,
    );
    return { id };
  });
}

const badgeCreate = z.strictObject({
  slug: slugField,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  icon: z.string().trim().min(1).max(80),
  rule: BadgeRule,
  tier: z.enum(['bronze', 'silver', 'gold']),
});

const badgeUpdate = z.strictObject({
  id: z.uuid(),
  slug: slugField.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().min(1).max(500).optional(),
  icon: z.string().trim().min(1).max(80).optional(),
  rule: BadgeRule.optional(),
  tier: z.enum(['bronze', 'silver', 'gold']).optional(),
});

const missionCreate = z.strictObject({
  slug: slugField,
  title: z.string().trim().min(1).max(120),
  type: z.enum(['learn', 'review', 'apply']),
  target: z.number().int().min(1).max(100_000),
  xpReward: z.number().int().min(0).max(100_000),
});

const missionUpdate = z.strictObject({
  id: z.uuid(),
  slug: slugField.optional(),
  title: z.string().trim().min(1).max(120).optional(),
  type: z.enum(['learn', 'review', 'apply']).optional(),
  target: z.number().int().min(1).max(100_000).optional(),
  xpReward: z.number().int().min(0).max(100_000).optional(),
});

const planCreate = z.strictObject({
  code: z.enum(['free', 'pro_monthly', 'pro_yearly', 'byok_monthly', 'byok_yearly']),
  name: z.string().trim().min(1).max(120),
  priceIdr: z.number().int().min(0).max(100_000_000),
  interval: z.enum(['month', 'year']),
  limits: PlanLimits,
  isActive: z.boolean().default(true),
});

const planUpdate = z
  .strictObject({
    id: z.uuid(),
    name: z.string().trim().min(1).max(120).optional(),
    priceIdr: z.number().int().min(0).max(100_000_000).optional(),
    interval: z.enum(['month', 'year']).optional(),
    limits: PlanLimits.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 1);

export type BadgeRow = typeof badges.$inferSelect;
export type MissionTemplateRow = typeof missionTemplates.$inferSelect;
export type PlanRow = typeof plans.$inferSelect;

export async function listBadges(): Promise<BadgeRow[]> {
  await requireAdmin('/admin/catalog');
  return db.select().from(badges).orderBy(asc(badges.tier), asc(badges.name));
}

export async function createBadge(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = badgeCreate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [created] = await tx.insert(badges).values(parsed.data).returning({ id: badges.id });
    if (!created) throw new AdminError('processingFailed');
    await logAudit(
      {
        actorId: actor.id,
        action: 'badge.create',
        targetType: 'badge',
        targetId: created.id,
        meta: { slug: parsed.data.slug, tier: parsed.data.tier },
      },
      tx,
    );
    return { id: created.id };
  });
}

export async function updateBadge(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = badgeUpdate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { id, ...changes } = parsed.data;
  if (Object.keys(changes).length === 0) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(badges)
      .set(changes)
      .where(eq(badges.id, id))
      .returning({ id: badges.id });
    if (!updated) throw new AdminError('notFound');
    await logAudit(
      {
        actorId: actor.id,
        action: 'badge.update',
        targetType: 'badge',
        targetId: id,
        meta: { slug: changes.slug ?? null, tier: changes.tier ?? null },
      },
      tx,
    );
    return { id };
  });
}

export async function listMissionTemplates(): Promise<MissionTemplateRow[]> {
  await requireAdmin('/admin/catalog');
  return db
    .select()
    .from(missionTemplates)
    .orderBy(asc(missionTemplates.type), asc(missionTemplates.title));
}

export async function createMissionTemplate(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = missionCreate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(missionTemplates)
      .values(parsed.data)
      .returning({ id: missionTemplates.id });
    if (!created) throw new AdminError('processingFailed');
    await logAudit(
      {
        actorId: actor.id,
        action: 'mission_template.create',
        targetType: 'mission_template',
        targetId: created.id,
        meta: { slug: parsed.data.slug, type: parsed.data.type },
      },
      tx,
    );
    return { id: created.id };
  });
}

export async function updateMissionTemplate(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = missionUpdate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { id, ...changes } = parsed.data;
  if (Object.keys(changes).length === 0) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(missionTemplates)
      .set(changes)
      .where(eq(missionTemplates.id, id))
      .returning({ id: missionTemplates.id });
    if (!updated) throw new AdminError('notFound');
    await logAudit(
      {
        actorId: actor.id,
        action: 'mission_template.update',
        targetType: 'mission_template',
        targetId: id,
        meta: { slug: changes.slug ?? null, type: changes.type ?? null },
      },
      tx,
    );
    return { id };
  });
}

export async function listPlans(): Promise<PlanRow[]> {
  await requireAdmin('/admin/catalog');
  return db.select().from(plans).orderBy(asc(plans.code));
}

export async function createPlan(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = planCreate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [created] = await tx.insert(plans).values(parsed.data).returning({ id: plans.id });
    if (!created) throw new AdminError('processingFailed');
    await logAudit(
      {
        actorId: actor.id,
        action: 'plan.create',
        targetType: 'plan',
        targetId: created.id,
        meta: { code: parsed.data.code, priceIdr: parsed.data.priceIdr },
      },
      tx,
    );
    return { id: created.id };
  });
}

/** Plan `code` is immutable; price changes are an admin decision recorded here. */
export async function updatePlan(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/catalog');
  const parsed = planUpdate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { id, ...changes } = parsed.data;

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(plans)
      .set(changes)
      .where(eq(plans.id, id))
      .returning({ id: plans.id, code: plans.code });
    if (!updated) throw new AdminError('notFound');
    await logAudit(
      {
        actorId: actor.id,
        action: 'plan.update',
        targetType: 'plan',
        targetId: id,
        meta: {
          code: updated.code,
          priceIdr: changes.priceIdr ?? null,
          isActive: changes.isActive ?? null,
        },
      },
      tx,
    );
    return { id };
  });
}
