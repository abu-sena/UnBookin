import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { byokModelPrefs, byokModels } from '@/db/schema';

/** E12 AC5: BYOK users pick a model for these two task families only. */
export const BYOK_MODEL_CATEGORIES = ['module_writing', 'mentor'] as const;
export type ByokModelCategory = (typeof BYOK_MODEL_CATEGORIES)[number];

/**
 * Task names used by the AI routers. Only these two categories exist; any task
 * outside this map (grading, embedding, ...) keeps the configured model.
 */
const TASK_CATEGORY: Readonly<Record<string, ByokModelCategory>> = {
  outline: 'module_writing',
  module: 'module_writing',
  quiz: 'module_writing',
  cards: 'module_writing',
  tagging: 'module_writing',
  mentor_chat: 'mentor',
};

export function byokCategoryForTask(task: string): ByokModelCategory | null {
  return TASK_CATEGORY[task] ?? null;
}

export type ByokModelOption = {
  id: string;
  category: ByokModelCategory;
  model: string;
  label: string;
  sortOrder: number;
};

export type ByokCategoryOptions = {
  category: ByokModelCategory;
  models: ByokModelOption[];
  selectedId: string | null;
};

export type ByokModelOptions = { categories: ByokCategoryOptions[] };

type ReadDatabase = Pick<typeof db, 'select'>;

/** Active admin-allowed models per category plus the user's current pick. */
export async function getByokModelOptionsForUser(
  userId: string,
  database: ReadDatabase = db,
): Promise<ByokModelOptions> {
  const [modelRows, prefRows] = await Promise.all([
    database
      .select({
        id: byokModels.id,
        category: byokModels.category,
        model: byokModels.model,
        label: byokModels.label,
        sortOrder: byokModels.sortOrder,
      })
      .from(byokModels)
      .where(eq(byokModels.isActive, true))
      .orderBy(asc(byokModels.category), asc(byokModels.sortOrder), asc(byokModels.label)),
    database
      .select({ category: byokModelPrefs.category, byokModelId: byokModelPrefs.byokModelId })
      .from(byokModelPrefs)
      .where(eq(byokModelPrefs.userId, userId)),
  ]);

  return {
    categories: BYOK_MODEL_CATEGORIES.map((category) => ({
      category,
      models: modelRows.filter((row) => row.category === category),
      selectedId: prefRows.find((row) => row.category === category)?.byokModelId ?? null,
    })),
  };
}

/**
 * Router helper: returns the active pick for a task, or null when the task has
 * no category, the user has no pick, or the pick was deactivated.
 */
export async function resolveByokModelForTask(
  userId: string,
  task: string,
  database: ReadDatabase = db,
): Promise<string | null> {
  const category = byokCategoryForTask(task);
  if (!category) return null;

  const [row] = await database
    .select({ model: byokModels.model })
    .from(byokModelPrefs)
    .innerJoin(byokModels, eq(byokModels.id, byokModelPrefs.byokModelId))
    .where(
      and(
        eq(byokModelPrefs.userId, userId),
        eq(byokModelPrefs.category, category),
        eq(byokModels.category, category),
        eq(byokModels.isActive, true),
      ),
    )
    .limit(1);

  return row?.model ?? null;
}
