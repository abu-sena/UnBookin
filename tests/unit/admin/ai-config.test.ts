import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  resetTaskConfigCache: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/db', async () => {
  const { fake } = await import('./fake-db');
  return { db: fake.db };
});
vi.mock('@/lib/auth/session', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('@/lib/ai/task-config', () => ({
  resetTaskConfigCache: mocks.resetTaskConfigCache,
}));

import { aiTaskConfigs, auditLogs, byokModels } from '@/db/schema';
import { fake } from './fake-db';
import {
  createByokModel,
  deleteByokModel,
  updateAiTaskConfig,
  updateByokModel,
} from '@/lib/admin/ai-config';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const ADMIN = { id: ACTOR, role: 'admin' as const };
const MODEL_ID = '33333333-3333-4333-8333-333333333333';
const CONFIG_ID = 'cccccccc-3333-4333-8333-cccccccccccc';

beforeEach(() => {
  fake.reset();
  mocks.requireAdmin.mockReset().mockResolvedValue(ADMIN);
  mocks.resetTaskConfigCache.mockReset();
});

describe('admin AI configuration', () => {
  it('refuses non-admins before writing', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('notFound'));
    await expect(
      updateAiTaskConfig({
        task: 'outline',
        model: 'vendor/model',
        temperature: 0.5,
        maxTokens: 1000,
        isActive: true,
      }),
    ).rejects.toThrow('notFound');
    expect(fake.records.updates).toHaveLength(0);
  });

  it('updates an existing task, audits it and resets the config cache', async () => {
    fake.queue([{ id: CONFIG_ID }], []);

    await expect(
      updateAiTaskConfig({
        task: 'outline',
        model: 'vendor/model',
        fallbackModel: '',
        temperature: 1.2,
        maxTokens: 32000,
        isActive: true,
      }),
    ).resolves.toEqual({ task: 'outline' });

    expect(fake.records.updates[0]?.table).toBe(aiTaskConfigs);
    expect(fake.records.updates[0]?.set).toMatchObject({
      model: 'vendor/model',
      fallbackModel: null,
      temperature: 1.2,
      maxOutputTokens: 32000,
      isActive: true,
    });
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'ai_config.update',
      targetType: 'ai_task_config',
      targetId: CONFIG_ID,
    });
    expect(mocks.resetTaskConfigCache).toHaveBeenCalledTimes(1);
  });

  it('rejects out-of-range temperature and tokens', async () => {
    await expect(
      updateAiTaskConfig({
        task: 'outline',
        model: 'vendor/model',
        temperature: 2.1,
        maxTokens: 1000,
        isActive: true,
      }),
    ).rejects.toMatchObject({ code: 'invalidInput' });
    await expect(
      updateAiTaskConfig({
        task: 'outline',
        model: 'vendor/model',
        temperature: 0.5,
        maxTokens: 0,
        isActive: true,
      }),
    ).rejects.toMatchObject({ code: 'invalidInput' });
    expect(fake.records.transactions).toBe(0);
  });

  it('does not reset the cache when the task does not exist', async () => {
    fake.queue([]);
    await expect(
      updateAiTaskConfig({
        task: 'missing',
        model: 'vendor/model',
        temperature: 0.5,
        maxTokens: 1000,
        isActive: true,
      }),
    ).rejects.toMatchObject({ code: 'notFound' });
    expect(mocks.resetTaskConfigCache).not.toHaveBeenCalled();
  });

  it('validates the vendor/model shape for BYOK model ids', async () => {
    for (const model of ['no-slash', '/model', 'vendor/', 'two/slash/model', 'has space/x']) {
      await expect(
        createByokModel({ category: 'mentor', model, label: 'Model' }),
      ).rejects.toMatchObject({ code: 'invalidInput' });
    }
    expect(fake.records.transactions).toBe(0);
  });

  it('creates, updates and deletes BYOK models with audit rows', async () => {
    fake.queue([{ id: MODEL_ID }], []);
    await expect(
      createByokModel({
        category: 'mentor',
        model: 'vendor/model-1',
        label: 'Model 1',
        sortOrder: 2,
      }),
    ).resolves.toEqual({ id: MODEL_ID });
    expect(fake.records.inserts.find((row) => row.table === byokModels)?.values).toMatchObject({
      category: 'mentor',
      model: 'vendor/model-1',
      label: 'Model 1',
      isActive: true,
      sortOrder: 2,
    });
    expect(fake.records.inserts.find((row) => row.table === auditLogs)?.values).toMatchObject({
      action: 'byok_model.create',
      targetId: MODEL_ID,
    });

    fake.queue([{ id: MODEL_ID }], []);
    await updateByokModel({ id: MODEL_ID, isActive: false });
    expect(fake.records.updates[0]?.set).toEqual({ isActive: false });

    fake.queue([{ id: MODEL_ID }], []);
    await deleteByokModel({ id: MODEL_ID });
    expect(fake.records.deletes[0]?.table).toBe(byokModels);
    expect(fake.records.inserts.at(-1)?.values).toMatchObject({
      action: 'byok_model.delete',
      targetId: MODEL_ID,
    });
  });
});
