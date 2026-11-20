import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/db', async () => {
  const { fake } = await import('../admin/fake-db');
  return { db: fake.db };
});

import { fake } from '../admin/fake-db';
import {
  byokCategoryForTask,
  getByokModelOptionsForUser,
  resolveByokModelForTask,
} from '@/lib/byok/model-prefs';

const USER = '8f9e3f1e-5d2a-4c6e-9b4d-1a2b3c4d5e6f';
const MODEL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const MODEL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

beforeEach(() => fake.reset());

describe('BYOK task categories', () => {
  it('maps generation tasks to module_writing and mentor_chat to mentor', () => {
    for (const task of ['outline', 'module', 'quiz', 'cards', 'tagging']) {
      expect(byokCategoryForTask(task)).toBe('module_writing');
    }
    expect(byokCategoryForTask('mentor_chat')).toBe('mentor');
  });

  it('leaves unrelated tasks (grading, embedding) without a category', () => {
    expect(byokCategoryForTask('grade_short_answer')).toBeNull();
    expect(byokCategoryForTask('action_feedback')).toBeNull();
    expect(byokCategoryForTask('embedding')).toBeNull();
  });
});

describe('resolveByokModelForTask', () => {
  it('returns the active pick for the task category', async () => {
    fake.queue([{ model: 'vendor/picked' }]);
    await expect(resolveByokModelForTask(USER, 'module')).resolves.toBe('vendor/picked');
  });

  it('returns null when there is no active pick', async () => {
    fake.queue([]);
    await expect(resolveByokModelForTask(USER, 'mentor_chat')).resolves.toBeNull();
  });

  it('does not query for tasks without a category', async () => {
    await expect(resolveByokModelForTask(USER, 'grade_short_answer')).resolves.toBeNull();
    expect(fake.records.selects).toHaveLength(0);
  });
});

describe('getByokModelOptionsForUser', () => {
  it('groups active models per category and reports the pick', async () => {
    fake.queue(
      [
        { id: MODEL_A, category: 'module_writing', model: 'vendor/a', label: 'A', sortOrder: 0 },
        { id: MODEL_B, category: 'mentor', model: 'vendor/b', label: 'B', sortOrder: 1 },
      ],
      [{ category: 'mentor', byokModelId: MODEL_B }],
    );

    const options = await getByokModelOptionsForUser(USER);
    expect(options.categories).toEqual([
      {
        category: 'module_writing',
        models: [
          { id: MODEL_A, category: 'module_writing', model: 'vendor/a', label: 'A', sortOrder: 0 },
        ],
        selectedId: null,
      },
      {
        category: 'mentor',
        models: [
          { id: MODEL_B, category: 'mentor', model: 'vendor/b', label: 'B', sortOrder: 1 },
        ],
        selectedId: MODEL_B,
      },
    ]);
  });
});
