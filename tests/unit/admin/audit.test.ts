import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/db', () => ({ db: {} }));

import { logAudit, type AuditExecutor } from '@/lib/admin/audit';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const TARGET = '22222222-2222-4222-8222-222222222222';

function fakeExecutor() {
  const values = vi.fn(async () => undefined);
  const insert = vi.fn(() => ({ values }));
  return { executor: { insert } as unknown as AuditExecutor, insert, values };
}

describe('logAudit', () => {
  it('writes one row with ids, codes and numbers only', async () => {
    const { executor, values } = fakeExecutor();
    await logAudit(
      {
        actorId: ACTOR,
        action: 'user.disable',
        targetType: 'user',
        targetId: TARGET,
        meta: { reason: 'abuse', days: 3 },
      },
      executor,
    );
    expect(values).toHaveBeenCalledWith({
      actorId: ACTOR,
      action: 'user.disable',
      targetType: 'user',
      targetId: TARGET,
      meta: { reason: 'abuse', days: 3 },
    });
  });

  it('rejects malformed actions, nested meta and long strings before writing', async () => {
    const { executor, insert } = fakeExecutor();
    const base = { actorId: ACTOR, targetType: 'user', targetId: null };
    await expect(logAudit({ ...base, action: 'disable' }, executor)).rejects.toThrow();
    await expect(
      logAudit(
        { ...base, action: 'user.disable', meta: { nested: { a: 1 } } as never },
        executor,
      ),
    ).rejects.toThrow();
    await expect(
      logAudit({ ...base, action: 'user.disable', meta: { note: 'x'.repeat(201) } }, executor),
    ).rejects.toThrow();
    expect(insert).not.toHaveBeenCalled();
  });
});
