import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  getAdminDashboard: vi.fn(),
  searchUsers: vi.fn(),
  getAdminUser: vi.fn(),
  grantTemporaryPlan: vi.fn(),
  setUserDisabled: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/admin/dashboard', () => ({ getAdminDashboard: mocks.getAdminDashboard }));
vi.mock('@/lib/admin/users', () => ({
  searchUsers: mocks.searchUsers,
  getAdminUser: mocks.getAdminUser,
  grantTemporaryPlan: mocks.grantTemporaryPlan,
  setUserDisabled: mocks.setUserDisabled,
}));
vi.mock('@/lib/admin/ai-config', () => ({
  listAiTaskConfigs: vi.fn(),
  updateAiTaskConfig: vi.fn(),
  listByokModels: vi.fn(),
  createByokModel: vi.fn(),
  updateByokModel: vi.fn(),
  deleteByokModel: vi.fn(),
}));
vi.mock('@/lib/admin/catalog', () => ({
  listInterests: vi.fn(),
  createInterest: vi.fn(),
  updateInterest: vi.fn(),
  listDomains: vi.fn(),
  createDomain: vi.fn(),
  updateDomain: vi.fn(),
  listBadges: vi.fn(),
  createBadge: vi.fn(),
  updateBadge: vi.fn(),
  listMissionTemplates: vi.fn(),
  createMissionTemplate: vi.fn(),
  updateMissionTemplate: vi.fn(),
  listPlans: vi.fn(),
  createPlan: vi.fn(),
  updatePlan: vi.fn(),
}));
vi.mock('@/lib/admin/originals', () => ({
  listAdminOriginals: vi.fn(),
  createOriginal: vi.fn(),
  attachManuscript: vi.fn(),
  updateOriginalModule: vi.fn(),
  setOriginalPublished: vi.fn(),
  updateOriginal: vi.fn(),
}));
vi.mock('@/lib/admin/takedown', () => ({
  listTakedownRequests: vi.fn(),
  resolveTakedown: vi.fn(),
}));
vi.mock('@/lib/admin/failed-unbooks', () => ({ listFailedUnbooks: vi.fn() }));

import { AdminError } from '@/lib/admin/errors';
import {
  fetchAdminDashboard,
  grantAdminTemporaryPlan,
  searchAdminUsers,
  setAdminUserDisabled,
} from '@/lib/admin/actions';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const TARGET = '22222222-2222-4222-8222-222222222222';

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
});

describe('admin server actions', () => {
  it('maps safe admin errors and unexpected failures', async () => {
    mocks.setUserDisabled.mockRejectedValueOnce(new AdminError('forbidden'));
    await expect(setAdminUserDisabled({ userId: TARGET, disabled: true })).resolves.toEqual({
      ok: false,
      error: 'forbidden',
    });

    mocks.setUserDisabled.mockRejectedValueOnce(new Error('boom'));
    await expect(setAdminUserDisabled({ userId: TARGET, disabled: true })).resolves.toEqual({
      ok: false,
      error: 'processingFailed',
    });
  });

  it('never forwards a client-supplied actor id to the service', async () => {
    mocks.searchUsers.mockResolvedValue({ items: [], nextCursor: null });
    await searchAdminUsers({ q: 'sena', actorId: ACTOR, adminId: ACTOR, actor: { id: ACTOR } });
    expect(mocks.searchUsers).toHaveBeenCalledWith({ q: 'sena' });

    mocks.setUserDisabled.mockResolvedValue({ disabled: true, disabledAt: new Date() });
    await setAdminUserDisabled({ userId: TARGET, disabled: true, actorId: ACTOR });
    expect(mocks.setUserDisabled).toHaveBeenCalledWith({ userId: TARGET, disabled: true });
  });

  it('revalidates after a change but not after a read', async () => {
    mocks.getAdminDashboard.mockResolvedValue({ newUsersToday: 0 });
    const read = await fetchAdminDashboard();
    expect(read.ok).toBe(true);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();

    mocks.grantTemporaryPlan.mockResolvedValue({ subscriptionId: 's1', periodEnd: new Date() });
    const write = await grantAdminTemporaryPlan({
      userId: TARGET,
      planCode: 'pro_monthly',
      days: 7,
    });
    expect(write.ok).toBe(true);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/pengguna');
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/admin/pengguna/${TARGET}`);
  });
});
