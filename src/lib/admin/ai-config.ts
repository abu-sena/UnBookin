import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { aiTaskConfigs, byokModels } from '@/db/schema';
import { resetTaskConfigCache } from '@/lib/ai/task-config';
import { requireAdmin } from '@/lib/auth/session';
import { logAudit } from './audit';
import { AdminError } from './errors';

const MODEL_ID = /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._:-]*$/i;

export const byokModelInput = z.strictObject({
  category: z.enum(['module_writing', 'mentor']),
  model: z.string().trim().min(3).max(200).regex(MODEL_ID),
  label: z.string().trim().min(1).max(100),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(100_000).default(0),
});

const aiConfigSchema = z.strictObject({
  task: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(200),
  fallbackModel: z.string().trim().max(200).nullable().optional(),
  temperature: z.number().min(0).max(2),
  maxTokens: z.number().int().min(1).max(32_000),
  isActive: z.boolean(),
});

export type AiTaskConfigRow = {
  id: string;
  task: string;
  model: string;
  fallbackModel: string | null;
  temperature: number;
  maxOutputTokens: number;
  isActive: boolean;
};

export type ByokModelRow = {
  id: string;
  category: 'module_writing' | 'mentor';
  model: string;
  label: string;
  isActive: boolean;
  sortOrder: number;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === '23505'
  );
}

/** E16-03: the task list is read-only here; only existing tasks are updated. */
export async function listAiTaskConfigs(): Promise<AiTaskConfigRow[]> {
  await requireAdmin('/admin/ai');
  return db
    .select({
      id: aiTaskConfigs.id,
      task: aiTaskConfigs.task,
      model: aiTaskConfigs.model,
      fallbackModel: aiTaskConfigs.fallbackModel,
      temperature: aiTaskConfigs.temperature,
      maxOutputTokens: aiTaskConfigs.maxOutputTokens,
      isActive: aiTaskConfigs.isActive,
    })
    .from(aiTaskConfigs)
    .orderBy(asc(aiTaskConfigs.task));
}

/** E16-03: model ids are admin data, never hard-coded; the cache is reset after commit. */
export async function updateAiTaskConfig(input: unknown): Promise<{ task: string }> {
  const actor = await requireAdmin('/admin/ai');
  const parsed = aiConfigSchema.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { task, model, fallbackModel, temperature, maxTokens, isActive } = parsed.data;

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(aiTaskConfigs)
      .set({
        model,
        fallbackModel: fallbackModel?.trim() ? fallbackModel.trim() : null,
        temperature,
        maxOutputTokens: maxTokens,
        isActive,
      })
      .where(eq(aiTaskConfigs.task, task))
      .returning({ id: aiTaskConfigs.id });
    if (!updated) throw new AdminError('notFound');

    await logAudit(
      {
        actorId: actor.id,
        action: 'ai_config.update',
        targetType: 'ai_task_config',
        targetId: updated.id,
        meta: { task, model, isActive },
      },
      tx,
    );
  });

  resetTaskConfigCache();
  return { task };
}

export async function listByokModels(): Promise<ByokModelRow[]> {
  await requireAdmin('/admin/ai');
  return db
    .select({
      id: byokModels.id,
      category: byokModels.category,
      model: byokModels.model,
      label: byokModels.label,
      isActive: byokModels.isActive,
      sortOrder: byokModels.sortOrder,
    })
    .from(byokModels)
    .orderBy(asc(byokModels.category), asc(byokModels.sortOrder), asc(byokModels.label));
}

export async function createByokModel(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/ai');
  const parsed = byokModelInput.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');

  try {
    return await db.transaction(async (tx) => {
      const [created] = await tx.insert(byokModels).values(parsed.data).returning({
        id: byokModels.id,
      });
      if (!created) throw new AdminError('processingFailed');

      await logAudit(
        {
          actorId: actor.id,
          action: 'byok_model.create',
          targetType: 'byok_model',
          targetId: created.id,
          meta: { category: parsed.data.category, model: parsed.data.model },
        },
        tx,
      );
      return { id: created.id };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AdminError('conflict');
    throw error;
  }
}

const byokModelUpdate = z
  .strictObject({
    id: z.uuid(),
    category: z.enum(['module_writing', 'mentor']).optional(),
    model: z.string().trim().min(3).max(200).regex(MODEL_ID).optional(),
    label: z.string().trim().min(1).max(100).optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(100_000).optional(),
  })
  .refine(
    (value) =>
      value.category !== undefined ||
      value.model !== undefined ||
      value.label !== undefined ||
      value.isActive !== undefined ||
      value.sortOrder !== undefined,
  );

export async function updateByokModel(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/ai');
  const parsed = byokModelUpdate.safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');
  const { id, ...changes } = parsed.data;

  try {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(byokModels)
        .set(changes)
        .where(eq(byokModels.id, id))
        .returning({ id: byokModels.id });
      if (!updated) throw new AdminError('notFound');

      await logAudit(
        {
          actorId: actor.id,
          action: 'byok_model.update',
          targetType: 'byok_model',
          targetId: id,
          meta: {
            category: changes.category ?? null,
            model: changes.model ?? null,
            isActive: changes.isActive ?? null,
          },
        },
        tx,
      );
      return { id };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AdminError('conflict');
    throw error;
  }
}

export async function deleteByokModel(input: unknown): Promise<{ id: string }> {
  const actor = await requireAdmin('/admin/ai');
  const parsed = z.strictObject({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) throw new AdminError('invalidInput');

  return db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(byokModels)
      .where(eq(byokModels.id, parsed.data.id))
      .returning({ id: byokModels.id });
    if (!deleted) throw new AdminError('notFound');

    await logAudit(
      {
        actorId: actor.id,
        action: 'byok_model.delete',
        targetType: 'byok_model',
        targetId: deleted.id,
      },
      tx,
    );
    return { id: deleted.id };
  });
}
