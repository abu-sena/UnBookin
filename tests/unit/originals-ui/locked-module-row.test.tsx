import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OriginalLockedActions } from '@/components/originals/original-locked-actions';
import { OriginalModuleRow } from '@/components/originals/original-module-row';
import { formatIdr } from '@/components/originals/format';
import messages from '@/messages/id.json';
import { CATALOG_ITEM, ORIGINAL_DETAIL, PLANS, textPattern, wrap } from './fixtures';

vi.mock('@/lib/originals/actions', () => ({
  startOriginal: vi.fn(),
  startOriginalCheckout: vi.fn(),
}));
vi.mock('@/components/billing/snap-checkout', () => ({ runSnapCheckout: vi.fn() }));
vi.mock('@/components/billing/paywall-sheet', () => ({ PaywallSheet: () => null }));

const UNBOOK_ID = '22222222-2222-4222-8222-222222222222';
const sample = ORIGINAL_DETAIL.modules[0]!;
const locked = ORIGINAL_DETAIL.modules[1]!;

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('OriginalModuleRow', () => {
  it('links an open module to the reader and marks a sample module', () => {
    render(
      wrap(
        <ul>
          <OriginalModuleRow
            index={0}
            module={sample}
            accessible
            href={`/unbook/${UNBOOK_ID}/module/${sample.moduleId}`}
          />
        </ul>,
      ),
    );

    expect(screen.getByRole('link', { name: /Mulai dari satu prioritas/ })).toHaveAttribute(
      'href',
      `/unbook/${UNBOOK_ID}/module/${sample.moduleId}`,
    );
    expect(screen.getByText(messages.originals.detail.sampleBadge)).toBeInTheDocument();
    expect(screen.queryByText(messages.originals.detail.lockedBadge)).not.toBeInTheDocument();
  });

  it('shows a locked module with buy and upgrade actions instead of a link', () => {
    render(
      wrap(
        <ul>
          <OriginalModuleRow
            index={1}
            module={locked}
            accessible={false}
            lockedAction={
              <OriginalLockedActions
                originalId={CATALOG_ITEM.id}
                priceIdr={CATALOG_ITEM.priceIdr}
                clientKey="SB-Mid-client-test"
                snapUrl="https://app.sandbox.midtrans.com/snap/snap.js"
                returnPath={`/originals/${CATALOG_ITEM.slug}`}
                plans={PLANS}
              />
            }
          />
        </ul>,
      ),
    );

    expect(screen.getByText(messages.originals.detail.lockedBadge)).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: textPattern(
          messages.originals.detail.actions.buy.replace(
            '{price}',
            formatIdr(CATALOG_ITEM.priceIdr),
          ),
        ),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: messages.originals.detail.actions.upgrade }),
    ).toBeInTheDocument();
  });
});
