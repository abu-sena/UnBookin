import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildOriginalJsonLd,
  buildOriginalMetadata,
} from '@/components/originals/original-metadata';
import { CATALOG_ITEM } from './fixtures';

const mocks = vi.hoisted(() => ({ listPublishedOriginals: vi.fn() }));

vi.mock('@/lib/originals/queries', () => ({
  listPublishedOriginals: mocks.listPublishedOriginals,
}));

import sitemap from '@/app/sitemap';

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = 'https://example.test';
  mocks.listPublishedOriginals.mockReset();
});

describe('sitemap', () => {
  it('includes the catalog and only the published Originals returned by the query', async () => {
    mocks.listPublishedOriginals.mockResolvedValue([
      { ...CATALOG_ITEM, slug: 'fokus-dalam' },
      { ...CATALOG_ITEM, id: 'other', slug: 'belajar-cepat' },
    ]);

    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain('https://example.test/originals');
    expect(urls).toContain('https://example.test/originals/fokus-dalam');
    expect(urls).toContain('https://example.test/originals/belajar-cepat');
    expect(urls.filter((url) => url.startsWith('https://example.test/originals/'))).toHaveLength(2);
    expect(mocks.listPublishedOriginals).toHaveBeenCalledTimes(1);
  });

  it('keeps the legal entries when the Originals query fails', async () => {
    mocks.listPublishedOriginals.mockRejectedValue(new Error('database down'));

    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).toContain('https://example.test/');
    expect(urls).toContain('https://example.test/syarat');
    expect(urls.some((url) => url.startsWith('https://example.test/originals/'))).toBe(false);
  });
});

describe('metadata', () => {
  it('publishes title, description and OpenGraph for the Original', () => {
    const metadata = buildOriginalMetadata({
      title: 'Fokus Dalam — Original Unbookin',
      description: 'Panduan fokus.',
      coverUrl: null,
      path: '/originals/fokus-dalam',
    });

    expect(metadata.title).toBe('Fokus Dalam — Original Unbookin');
    expect(metadata.description).toBe('Panduan fokus.');
    expect(metadata.openGraph?.title).toBe('Fokus Dalam — Original Unbookin');
    expect(metadata.openGraph?.description).toBe('Panduan fokus.');
  });

  it('emits Book structured data with the IDR offer', () => {
    const jsonLd = buildOriginalJsonLd({
      title: CATALOG_ITEM.title,
      authorName: CATALOG_ITEM.authorName,
      description: 'Panduan fokus.',
      priceIdr: CATALOG_ITEM.priceIdr,
      sampleUrl: 'https://example.test/originals/fokus-dalam',
    });

    expect(jsonLd['@type']).toBe('Book');
    expect(jsonLd.author).toEqual({ '@type': 'Person', name: CATALOG_ITEM.authorName });
    expect(jsonLd.offers).toMatchObject({ price: CATALOG_ITEM.priceIdr, priceCurrency: 'IDR' });
  });
});
