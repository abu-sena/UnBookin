import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '@/messages/id.json';

const mocks = vi.hoisted(() => ({
  grantAdminTemporaryPlan: vi.fn(),
  setAdminUserDisabled: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/lib/admin/actions', () => ({
  grantAdminTemporaryPlan: mocks.grantAdminTemporaryPlan,
  setAdminUserDisabled: mocks.setAdminUserDisabled,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock('@/components/layout/sheet', () => ({
  Sheet: ({
    open,
    title,
    children,
  }: {
    open: boolean;
    title?: ReactNode;
    children: ReactNode;
  }) => (open ? <div role="dialog" aria-label={typeof title === 'string' ? title : 'sheet'}>{children}</div> : null),
}));

import { UserActions } from '@/components/admin/user-actions';
import { renderWithIntl } from './helpers';

const t = messages.admin.users.detail;

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
});
afterEach(cleanup);

describe('UserActions', () => {
  it('blocks out-of-range grant days before calling the server', async () => {
    renderWithIntl(<UserActions userId="u1" disabled={false} canDisable />);

    fireEvent.change(screen.getByLabelText(t.grantDays), { target: { value: '0' } });
    fireEvent.submit(screen.getByRole('button', { name: t.grantSubmit }).closest('form')!);

    expect(mocks.grantAdminTemporaryPlan).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(t.grantDaysHint));
  });

  it('grants a valid temporary plan', async () => {
    mocks.grantAdminTemporaryPlan.mockResolvedValue({ ok: true, data: {} });
    renderWithIntl(<UserActions userId="u1" disabled={false} canDisable />);

    fireEvent.submit(screen.getByRole('button', { name: t.grantSubmit }).closest('form')!);

    await waitFor(() =>
      expect(mocks.grantAdminTemporaryPlan).toHaveBeenCalledWith({
        userId: 'u1',
        planCode: 'pro_monthly',
        days: 7,
      }),
    );
  });

  it('confirms before disabling an account', async () => {
    mocks.setAdminUserDisabled.mockResolvedValue({ ok: true, data: {} });
    renderWithIntl(<UserActions userId="u1" disabled={false} canDisable />);

    fireEvent.click(screen.getByRole('button', { name: t.disableButton }));
    expect(mocks.setAdminUserDisabled).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: t.confirmAction }));
    await waitFor(() =>
      expect(mocks.setAdminUserDisabled).toHaveBeenCalledWith({ userId: 'u1', disabled: true }),
    );
  });

  it('cannot disable when not allowed', () => {
    renderWithIntl(<UserActions userId="u1" disabled={false} canDisable={false} />);
    expect(screen.getByRole('button', { name: t.disableButton })).toBeDisabled();
  });
});
