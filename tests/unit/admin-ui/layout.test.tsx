import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth/session', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
}));
vi.mock('@/components/admin/admin-nav', () => ({ AdminNav: () => null }));

import AdminLayout, { generateMetadata } from '@/app/(admin)/admin/layout';

afterEach(cleanup);

describe('admin layout', () => {
  it('requires an admin before rendering the panel', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: 'admin-1', role: 'admin' });
    render(await AdminLayout({ children: <div>panel</div> }));
    expect(mocks.requireAdmin).toHaveBeenCalledWith('/admin');
  });

  it('marks admin pages as noindex', async () => {
    const metadata = await generateMetadata();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
