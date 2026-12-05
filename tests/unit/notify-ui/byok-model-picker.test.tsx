import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setByokModelPref } from '@/lib/byok/actions';
import { ByokModelPicker } from '@/components/byok/byok-model-picker';
import { EMPTY_MODEL_OPTIONS, MODEL_OPTIONS, wrap } from './fixtures';

vi.mock('@/lib/byok/actions', () => ({
  setByokModelPref: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(setByokModelPref).mockReset();
  vi.mocked(setByokModelPref).mockResolvedValue({ ok: true });
});

afterEach(cleanup);

describe('ByokModelPicker', () => {
  it('explains the BYOK requirement when the plan is not BYOK', () => {
    render(
      wrap(
        <ByokModelPicker isByokPlan={false} hasKey={false} initialOptions={MODEL_OPTIONS} />,
      ),
    );

    expect(screen.getByText(/hanya tersedia untuk paket Pro BYOK/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('asks to connect a key on a BYOK plan without one', () => {
    render(
      wrap(<ByokModelPicker isByokPlan hasKey={false} initialOptions={MODEL_OPTIONS} />),
    );

    expect(screen.getByText(/Hubungkan kunci OpenRouter/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('shows the two category selects on a connected BYOK plan', () => {
    render(wrap(<ByokModelPicker isByokPlan hasKey initialOptions={MODEL_OPTIONS} />));

    expect(screen.getByLabelText('Menulis modul')).toHaveValue('model-write-1');
    expect(screen.getByLabelText('Mentor')).toHaveValue('');
    expect(screen.getAllByRole('option', { name: 'Bawaan Unbookin' })).toHaveLength(2);
  });

  it('saves null when "Bawaan Unbookin" is chosen', async () => {
    render(wrap(<ByokModelPicker isByokPlan hasKey initialOptions={MODEL_OPTIONS} />));

    fireEvent.change(screen.getByLabelText('Menulis modul'), { target: { value: '' } });
    await act(async () => {});

    expect(setByokModelPref).toHaveBeenCalledWith({
      category: 'module_writing',
      byokModelId: null,
    });
  });

  it('saves the chosen model id', async () => {
    render(wrap(<ByokModelPicker isByokPlan hasKey initialOptions={MODEL_OPTIONS} />));

    fireEvent.change(screen.getByLabelText('Menulis modul'), {
      target: { value: 'model-write-2' },
    });
    await act(async () => {});

    expect(setByokModelPref).toHaveBeenCalledWith({
      category: 'module_writing',
      byokModelId: 'model-write-2',
    });
  });

  it('shows a calm message when the admin has not added models', () => {
    render(wrap(<ByokModelPicker isByokPlan hasKey initialOptions={EMPTY_MODEL_OPTIONS} />));

    expect(screen.getAllByText(/Admin belum menambahkan model/)).toHaveLength(2);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('rolls back the selection when saving fails', async () => {
    vi.mocked(setByokModelPref).mockResolvedValue({ ok: false, error: 'invalidInput' });
    render(wrap(<ByokModelPicker isByokPlan hasKey initialOptions={MODEL_OPTIONS} />));

    const select = screen.getByLabelText('Menulis modul');
    fireEvent.change(select, { target: { value: 'model-write-2' } });
    await act(async () => {});

    expect(select).toHaveValue('model-write-1');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Pilihan model belum tersimpan. Coba lagi, ya.',
    );
  });
});
