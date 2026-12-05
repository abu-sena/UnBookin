import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OriginalDetailActions,
  type OriginalAccessState,
} from '@/components/originals/original-detail-actions';
import { formatIdr } from '@/components/originals/format';
import messages from '@/messages/id.json';
import { CATALOG_ITEM, PLANS, textPattern, wrap } from './fixtures';

const mocks = vi.hoisted(() => ({
  startOriginal: vi.fn(),
  startOriginalCheckout: vi.fn(),
  runSnapCheckout: vi.fn(),
  push: vi.fn(),
}));

vi.mock('@/lib/originals/actions', () => ({
  startOriginal: mocks.startOriginal,
  startOriginalCheckout: mocks.startOriginalCheckout,
}));
vi.mock('@/components/billing/snap-checkout', () => ({
  runSnapCheckout: mocks.runSnapCheckout,
}));
vi.mock('@/components/billing/paywall-sheet', () => ({ PaywallSheet: () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));

const RETURN_PATH = `/originals/${CATALOG_ITEM.slug}`;
const UNBOOK_ID = '22222222-2222-4222-8222-222222222222';
const CLIENT_KEY = 'SB-Mid-client-test';
const SNAP_URL = 'https://app.sandbox.midtrans.com/snap/snap.js';
const ACTIONS = messages.originals.detail.actions;

beforeEach(() => {
  mocks.startOriginal.mockReset();
  mocks.startOriginalCheckout.mockReset();
  mocks.runSnapCheckout.mockReset();
  mocks.push.mockReset();
});

afterEach(cleanup);

function mount(state: OriginalAccessState, clientKey: string | null = CLIENT_KEY) {
  return render(
    wrap(
      <OriginalDetailActions
        state={state}
        originalId={CATALOG_ITEM.id}
        unbookId={UNBOOK_ID}
        priceIdr={CATALOG_ITEM.priceIdr}
        clientKey={clientKey}
        snapUrl={SNAP_URL}
        plans={PLANS}
        returnPath={RETURN_PATH}
      />,
    ),
  );
}

describe('OriginalDetailActions', () => {
  it('signed out sends the reader back to this page after signing in', () => {
    mount('signedOut');

    expect(screen.getByRole('link', { name: ACTIONS.signIn })).toHaveAttribute(
      'href',
      `/masuk?callbackUrl=${encodeURIComponent(RETURN_PATH)}`,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sample access offers the sample, the single purchase and the Pro upgrade', () => {
    mount('sample');

    expect(screen.getByRole('button', { name: ACTIONS.trySample })).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: textPattern(ACTIONS.buy.replace('{price}', formatIdr(CATALOG_ITEM.priceIdr))),
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ACTIONS.upgrade })).toBeInTheDocument();
  });

  it('plan access shows Mulai', () => {
    mount('plan');
    expect(screen.getByRole('button', { name: ACTIONS.start })).toBeInTheDocument();
  });

  it('a purchased Original shows Lanjutkan', () => {
    mount('purchase');
    expect(screen.getByRole('button', { name: ACTIONS.continue })).toBeInTheDocument();
  });

  it('starts checkout with the Original id and stores this page as the return path', async () => {
    mocks.startOriginalCheckout.mockResolvedValue({
      ok: true,
      data: { orderId: 'UB-original-1', token: 'token-1', redirectUrl: 'https://snap.test/1' },
    });
    mocks.runSnapCheckout.mockResolvedValue('popup');
    mount('sample');

    const buy = textPattern(ACTIONS.buy.replace('{price}', formatIdr(CATALOG_ITEM.priceIdr)));
    fireEvent.click(screen.getByRole('button', { name: buy }));

    await waitFor(() => {
      expect(mocks.startOriginalCheckout).toHaveBeenCalledWith({ originalId: CATALOG_ITEM.id });
    });
    expect(mocks.runSnapCheckout).toHaveBeenCalledWith(
      { orderId: 'UB-original-1', token: 'token-1', redirectUrl: 'https://snap.test/1' },
      { clientKey: CLIENT_KEY, snapUrl: SNAP_URL },
      RETURN_PATH,
    );
  });

  it('disables buying when the Snap client key is missing', () => {
    mount('sample', null);
    const buy = textPattern(ACTIONS.buy.replace('{price}', formatIdr(CATALOG_ITEM.priceIdr)));
    expect(screen.getByRole('button', { name: buy })).toBeDisabled();
    expect(screen.getByText(ACTIONS.missingClientKey)).toBeInTheDocument();
  });
});
