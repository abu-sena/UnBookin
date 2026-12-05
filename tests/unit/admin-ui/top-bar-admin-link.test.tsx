import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async (namespace: string) => (key: string) => `${namespace}.${key}`),
}));
vi.mock('@/lib/auth/actions', () => ({ signOutAction: vi.fn() }));
vi.mock('@/components/brand-logo', () => ({ BrandLogo: () => null }));
vi.mock('@/components/game/streak-flame', () => ({ StreakFlame: () => null }));
vi.mock('@/components/notifications/notification-bell', () => ({ NotificationBell: () => null }));
vi.mock('@/lib/auth/session', () => ({ getCurrentUser: vi.fn(async () => null) }));
vi.mock('@/lib/notify/queries', () => ({
  listNotifications: vi.fn(async () => []),
  getUnreadCount: vi.fn(async () => 0),
}));
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuLabel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

import { TopBar } from '@/components/layout/top-bar';

const ADMIN_LINK = 'admin.nav.adminLink';

afterEach(cleanup);

describe('TopBar admin link', () => {
  it('shows the Admin link for admins', async () => {
    render(await TopBar({ title: 'Admin', user: { name: 'Sena', role: 'admin' } }));
    expect(screen.getByRole('link', { name: ADMIN_LINK })).toHaveAttribute('href', '/admin');
  });

  it('hides the Admin link from regular users', async () => {
    render(await TopBar({ title: 'Beranda', user: { name: 'Sena', role: 'user' } }));
    expect(screen.queryByRole('link', { name: ADMIN_LINK })).not.toBeInTheDocument();
  });

  it('hides the Admin link from guests', async () => {
    render(await TopBar({ title: 'Beranda', user: { name: 'Sena', role: null } }));
    expect(screen.queryByRole('link', { name: ADMIN_LINK })).not.toBeInTheDocument();
  });
});
