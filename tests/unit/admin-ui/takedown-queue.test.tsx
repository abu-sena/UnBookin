import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '@/messages/id.json';

const mocks = vi.hoisted(() => ({
  resolveTakedownRequest: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/lib/admin/actions', () => ({ resolveTakedownRequest: mocks.resolveTakedownRequest }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

import { TakedownQueue } from '@/components/admin/takedown-queue';
import { renderWithIntl } from './helpers';

const t = messages.admin.takedowns;
const UNBOOK = '11111111-1111-4111-8111-111111111111';

const ITEM = {
  id: 'r1',
  reporterName: 'Sena',
  reporterEmail: 'sena@example.com',
  workTitle: 'Karya',
  description: 'Klaim',
  targetRef: UNBOOK,
  status: 'pending',
  createdAtIso: '2026-12-05T08:00:00.000Z',
};

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
});
afterEach(cleanup);

describe('TakedownQueue', () => {
  it('requires confirmation before taking content down', async () => {
    mocks.resolveTakedownRequest.mockResolvedValue({ ok: true, data: {} });
    renderWithIntl(<TakedownQueue items={[ITEM]} />);

    fireEvent.click(screen.getByRole('button', { name: t.takeDown }));
    expect(mocks.resolveTakedownRequest).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: t.takeDownConfirmAction }));
    await waitFor(() =>
      expect(mocks.resolveTakedownRequest).toHaveBeenCalledWith({
        requestId: 'r1',
        action: 'take_down',
        unbookId: UNBOOK,
      }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(t.takenDownSuccess);
  });

  it('confirms a rejection without needing an Unbook id', async () => {
    mocks.resolveTakedownRequest.mockResolvedValue({ ok: true, data: {} });
    renderWithIntl(<TakedownQueue items={[ITEM]} />);

    fireEvent.click(screen.getByRole('button', { name: t.reject }));
    expect(mocks.resolveTakedownRequest).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: t.rejectConfirmAction }));
    await waitFor(() =>
      expect(mocks.resolveTakedownRequest).toHaveBeenCalledWith({
        requestId: 'r1',
        action: 'reject',
      }),
    );
  });
});
