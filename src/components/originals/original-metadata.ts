import type { Metadata } from 'next';

export type OriginalMetadataInput = {
  title: string;
  description: string;
  coverUrl: string | null;
  path: string;
};

/** E13-01: title, description and OpenGraph for a public Original page. */
export function buildOriginalMetadata(input: OriginalMetadataInput): Metadata {
  return {
    title: input.title,
    description: input.description,
    openGraph: {
      title: input.title,
      description: input.description,
      type: 'book',
      url: input.path,
      ...(input.coverUrl ? { images: [{ url: input.coverUrl }] } : {}),
    },
  };
}

export type OriginalJsonLdInput = {
  title: string;
  authorName: string;
  description: string | null;
  priceIdr: number;
  sampleUrl: string;
};

/** E13-01: `Book` structured data for search engines. */
export function buildOriginalJsonLd(input: OriginalJsonLdInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: input.title,
    author: { '@type': 'Person', name: input.authorName },
    inLanguage: 'id',
    ...(input.description ? { description: input.description } : {}),
    ...(input.priceIdr > 0
      ? {
          offers: {
            '@type': 'Offer',
            price: input.priceIdr,
            priceCurrency: 'IDR',
            availability: 'https://schema.org/InStock',
            url: input.sampleUrl,
          },
        }
      : {}),
  };
}
