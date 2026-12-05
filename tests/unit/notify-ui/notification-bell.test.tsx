import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markAllRead, markRead } from '@/lib/notify/actions';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { EARLIER_LEVEL, UNREAD_REVIEW, wrap } from './fixtures';

const h = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: h.push }),
}));

vi.mock('@/lib/notify/actions', () => ({
  markRead: vi.fn(),
  markAllRead: vi.fn(),
}));

vi.mock('@/components/layout/sheet', () => ({
  Sheet: ({
    open,
    title,
    children,
    footer,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    footer?: ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
        {footer}
      </div>
    ) : null,
}));

beforeEach(() => {
  h.push.mockReset();
  vi.mocked(markRead).mockReset();
  vi.mocked(markAllRead).mockReset();
});

afterEach(cleanup);

describe('NotificationBell', () => {
  it('hides the badge when there are no unread notifications', () => {
    render(wrap(<NotificationBell unreadCount={0} items={[]} />));

    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
    expect(screen.getByTestId('notification-bell')).toHaveAccessibleName('Notifikasi');
  });

  it('shows the exact count below ten', () => {
    render(wrap(<NotificationBell unreadCount={3} items={[UNREAD_REVIEW]} />));

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('3');
    expect(screen.getByTestId('notification-bell')).toHaveAccessibleName(
      'Notifikasi, 3 belum dibaca',
    );
  });

  it('caps the badge at 9+', () => {
    render(wrap(<NotificationBell unreadCount={12} items={[UNREAD_REVIEW]} />));

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('9+');
  });

  it('marks an item read then navigates to its href', async () => {
    vi.mocked(markRead).mockResolvedValue({ ok: true });
    render(wrap(<NotificationBell unreadCount={1} items={[UNREAD_REVIEW]} />));

    fireEvent.click(screen.getByTestId('notification-bell'));
    fireEvent.click(screen.getByText('Kartu review menunggu'));

    await act(async () => {});

    expect(markRead).toHaveBeenCalledWith({ id: UNREAD_REVIEW.id });
    expect(h.push).toHaveBeenCalledWith('/review');
  });

  it('marks every notification read', async () => {
    vi.mocked(markAllRead).mockResolvedValue({ ok: true });
    render(
      wrap(<NotificationBell unreadCount={2} items={[UNREAD_REVIEW, EARLIER_LEVEL]} />),
    );

    fireEvent.click(screen.getByTestId('notification-bell'));
    fireEvent.click(screen.getByRole('button', { name: 'Tandai semua dibaca' }));

    await act(async () => {});

    expect(markAllRead).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
  });

  it('shows the empty state when there are no notifications', () => {
    render(wrap(<NotificationBell unreadCount={0} items={[]} />));

    fireEvent.click(screen.getByTestId('notification-bell'));

    expect(screen.getByText(/Belum ada notifikasi/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Unbook bacaan pertamamu' })).toHaveAttribute(
      'href',
      '/library',
    );
  });
});
