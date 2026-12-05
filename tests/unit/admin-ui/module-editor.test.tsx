import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '@/messages/id.json';

const mocks = vi.hoisted(() => ({
  saveOriginalModule: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/lib/admin/actions', () => ({ saveOriginalModule: mocks.saveOriginalModule }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

import { ModuleEditor } from '@/components/admin/module-editor';
import { renderWithIntl } from './helpers';

const t = messages.admin.originals.moduleEditor;

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
});
afterEach(cleanup);

describe('ModuleEditor', () => {
  it('reports a per-field error and does not save invalid content', async () => {
    renderWithIntl(<ModuleEditor moduleId="m1" title="Modul 1" content={null} />);

    fireEvent.change(screen.getByLabelText(t.estimatedMinutes), { target: { value: '1' } });
    fireEvent.submit(screen.getByRole('button', { name: t.save }).closest('form')!);

    expect(mocks.saveOriginalModule).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.getAllByRole('alert').some((node) => node.textContent?.includes(t.invalidField)),
      ).toBe(true),
    );
  });

  it('submits content that satisfies the shared schema', async () => {
    mocks.saveOriginalModule.mockResolvedValue({ ok: true, data: {} });
    renderWithIntl(<ModuleEditor moduleId="m1" title="Modul 1" content={null} />);

    fireEvent.change(screen.getByLabelText(t.estimatedMinutes), { target: { value: '12' } });
    fireEvent.submit(screen.getByRole('button', { name: t.save }).closest('form')!);

    await waitFor(() =>
      expect(mocks.saveOriginalModule).toHaveBeenCalledWith({
        moduleId: 'm1',
        content: expect.objectContaining({ estimatedMinutes: 12 }),
      }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(t.success);
  });
});
