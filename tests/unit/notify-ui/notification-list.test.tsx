import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markRead } from '@/lib/notify/actions';
import { loadMoreNotifications } from '@/components/notifications/actions';
import { NotificationList } from '@/components/notifications/notification-list';
import { EARLIER_LEVEL, UNREAD_REVIEW, wrap } from './fixtures';

const h = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: h.push }),
}));

vi.mock('@/lib/notify/actions', () => ({
  markRead: vi.fn(),
}));

vi.mock('@/components/notifications/actions', () => ({
  loadMoreNotifications: vi.fn(),
}));

beforeEach(() => {
  h.push.mockReset();
  vi.mocked(markRead).mockReset();
  vi.mocked(loadMoreNotifications).mockReset();
});

afterEach(cleanup);

describe('NotificationList', () => {
  it('renders an empty state with a single action when there are no items', () => {
    render(wrap(<NotificationList initialItems={[]} initialNextCursor={null} />));

    expect(screen.getByText(/Belum ada notifikasi/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Unbook bacaan pertamamu' })).toHaveAttribute(
      'href',
      '/library',
    );
    expect(screen.queryByRole('button', { name: 'Muat lagi' })).not.toBeInTheDocument();
  });

  it('loads the next page and appends it', async () => {
    vi.mocked(loadMoreNotifications).mockResolvedValue({
      ok: true,
      items: [EARLIER_LEVEL],
      nextCursor: null,
    });
    render(wrap(<NotificationList initialItems={[UNREAD_REVIEW]} initialNextCursor="c1" />));

    fireEvent.click(screen.getByRole('button', { name: 'Muat lagi' }));
    await act(async () => {});

    expect(loadMoreNotifications).toHaveBeenCalledWith({ cursor: 'c1' });
    expect(screen.getByText('Naik ke level 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Muat lagi' })).not.toBeInTheDocument();
  });

  it('marks an item read then navigates', async () => {
    vi.mocked(markRead).mockResolvedValue({ ok: true });
    render(wrap(<NotificationList initialItems={[UNREAD_REVIEW]} initialNextCursor={null} />));

    fireEvent.click(screen.getByText('Kartu review menunggu'));
    await act(async () => {});

    expect(markRead).toHaveBeenCalledWith({ id: UNREAD_REVIEW.id });
    expect(h.push).toHaveBeenCalledWith('/review');
  });

  it('keeps the button and reports an error when loading more fails', async () => {
    vi.mocked(loadMoreNotifications).mockResolvedValue({ ok: false });
    render(wrap(<NotificationList initialItems={[UNREAD_REVIEW]} initialNextCursor="c1" />));

    fireEvent.click(screen.getByRole('button', { name: 'Muat lagi' }));
    await act(async () => {});

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Notifikasi belum bisa dimuat. Coba lagi, ya.',
    );
    expect(screen.getByRole('button', { name: 'Muat lagi' })).toBeInTheDocument();
  });
});
