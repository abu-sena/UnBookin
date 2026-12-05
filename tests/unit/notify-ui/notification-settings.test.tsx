import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { updateNotificationPrefs } from '@/lib/notify/actions';
import { NotificationSettings } from '@/components/notifications/notification-settings';
import { ALL_PREFS_ON, wrap } from './fixtures';

vi.mock('@/lib/notify/actions', () => ({
  updateNotificationPrefs: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(updateNotificationPrefs).mockReset();
});

afterEach(cleanup);

describe('NotificationSettings', () => {
  it('renders all five email switches on by default', () => {
    render(wrap(<NotificationSettings initialPrefs={ALL_PREFS_ON} />));

    const labels = [
      'Unbook selesai',
      'Kartu jatuh tempo',
      'Streak terancam',
      'Ringkasan mingguan',
      'Pengingat perpanjangan',
    ];
    for (const label of labels) {
      expect(screen.getByRole('switch', { name: label })).toHaveAttribute(
        'aria-checked',
        'true',
      );
    }
    expect(screen.getByText(/Email hanya terkirim/)).toBeInTheDocument();
  });

  it('toggles optimistically and persists the change', async () => {
    vi.mocked(updateNotificationPrefs).mockResolvedValue({ ok: true, data: ALL_PREFS_ON });
    render(wrap(<NotificationSettings initialPrefs={ALL_PREFS_ON} />));

    const toggle = screen.getByRole('switch', { name: 'Streak terancam' });
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-checked', 'false');

    await act(async () => {});

    expect(updateNotificationPrefs).toHaveBeenCalledWith({ emailStreakRisk: false });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('rolls back and reports an error when saving fails', async () => {
    vi.mocked(updateNotificationPrefs).mockResolvedValue({ ok: false, error: 'unexpected' });
    render(wrap(<NotificationSettings initialPrefs={ALL_PREFS_ON} />));

    const toggle = screen.getByRole('switch', { name: 'Kartu jatuh tempo' });
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-checked', 'false');

    await act(async () => {});

    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Pengaturan belum tersimpan. Coba lagi, ya.',
    );
  });
});
