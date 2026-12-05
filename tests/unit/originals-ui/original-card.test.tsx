import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OriginalCard } from '@/components/originals/original-card';
import { formatIdr } from '@/components/originals/format';
import messages from '@/messages/id.json';
import { CATALOG_ITEM, textPattern, wrap } from './fixtures';

afterEach(cleanup);

function mount(item = CATALOG_ITEM) {
  return render(
    wrap(
      <ul>
        <OriginalCard item={item} />
      </ul>,
    ),
  );
}

describe('OriginalCard', () => {
  it('shows a paid Original price formatted as id-ID IDR', () => {
    mount();

    expect(screen.getByRole('heading', { name: CATALOG_ITEM.title })).toBeInTheDocument();
    expect(screen.getByText(`oleh ${CATALOG_ITEM.authorName}`)).toBeInTheDocument();
    expect(
      screen.getByText(textPattern(formatIdr(CATALOG_ITEM.priceIdr))),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(messages.originals.catalog.includedInPro),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: textPattern(CATALOG_ITEM.title) }),
    ).toHaveAttribute('href', `/originals/${CATALOG_ITEM.slug}`);
  });

  it('shows "Termasuk Pro" instead of Rp 0 for an included Original', () => {
    mount({ ...CATALOG_ITEM, priceIdr: 0 });

    expect(
      screen.getByText(messages.originals.catalog.includedInPro),
    ).toBeInTheDocument();
    expect(screen.queryByText(formatIdr(0))).not.toBeInTheDocument();
  });
});
