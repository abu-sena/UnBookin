import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  getPublishedOriginalBySlug,
  listPublishedOriginals,
  resolveOriginalCoverUrl,
} from '@/lib/originals/queries';
import { createRecordingDatabase } from '../library/recording-db';

const ORIGINAL_ID = '11111111-1111-4111-8111-111111111111';
const UNBOOK_ID = '22222222-2222-4222-8222-222222222222';

const catalogRow = {
  id: ORIGINAL_ID,
  slug: 'fokus-dalam',
  title: 'Fokus Dalam',
  authorName: 'Nadia Putri',
  coverKey: null,
  priceIdr: 129000,
  unbookId: UNBOOK_ID,
  interestSlug: 'produktivitas',
  interestName: 'Produktivitas',
};

const detailRow = {
  id: ORIGINAL_ID,
  slug: 'fokus-dalam',
  title: 'Fokus Dalam',
  authorName: 'Nadia Putri',
  description: 'Panduan fokus.',
  coverKey: null,
  priceIdr: 129000,
  sampleModuleCount: 1,
  unbookId: UNBOOK_ID,
  interestSlug: 'produktivitas',
  interestName: 'Produktivitas',
};

const moduleRows = [
  {
    moduleId: '33333333-3333-4333-8333-333333333333',
    title: 'Modul satu',
    summary: 'Ringkasan satu',
    estimatedMinutes: 12,
    sortOrder: 0,
  },
  {
    moduleId: '44444444-4444-4444-8444-444444444444',
    title: 'Modul dua',
    summary: 'Ringkasan dua',
    estimatedMinutes: 18,
    sortOrder: 1,
  },
];

function noContent(queries: ReturnType<typeof createRecordingDatabase>['queries']) {
  for (const query of queries) {
    expect(query.sql.toLowerCase()).not.toContain('content');
  }
}

describe('listPublishedOriginals', () => {
  it('returns only the public catalog fields with module stats', async () => {
    const { database, queries } = createRecordingDatabase([
      [catalogRow],
      [{ unbookId: UNBOOK_ID, moduleCount: 3, estimatedMinutes: '40' }],
    ]);

    const items = await listPublishedOriginals({}, database);

    expect(items).toEqual([
      {
        id: ORIGINAL_ID,
        slug: 'fokus-dalam',
        title: 'Fokus Dalam',
        authorName: 'Nadia Putri',
        coverUrl: null,
        interest: { slug: 'produktivitas', name: 'Produktivitas' },
        moduleCount: 3,
        estimatedMinutes: 40,
        priceIdr: 129000,
      },
    ]);
    expect(queries[0]?.sql).toContain('"is_published"');
    expect(queries[0]?.params).toContain(true);
    noContent(queries);
  });

  it('filters by interest slug when asked', async () => {
    const { database, queries } = createRecordingDatabase([[], []]);

    await listPublishedOriginals({ interest: 'produktivitas' }, database);

    expect(queries[0]?.params).toContain('produktivitas');
    expect(queries[0]?.params).toContain(true);
  });

  it('rejects malformed filters without querying', async () => {
    const { database, queries } = createRecordingDatabase([]);

    await expect(listPublishedOriginals({ interest: '' }, database)).resolves.toEqual([]);
    expect(queries).toHaveLength(0);
  });
});

describe('getPublishedOriginalBySlug', () => {
  it('returns the description and module summaries, marking samples', async () => {
    const { database, queries } = createRecordingDatabase([[detailRow], moduleRows]);

    const detail = await getPublishedOriginalBySlug('fokus-dalam', database);

    expect(detail?.title).toBe('Fokus Dalam');
    expect(detail?.modules).toEqual([
      {
        moduleId: moduleRows[0]!.moduleId,
        title: 'Modul satu',
        summary: 'Ringkasan satu',
        estimatedMinutes: 12,
        isSample: true,
      },
      {
        moduleId: moduleRows[1]!.moduleId,
        title: 'Modul dua',
        summary: 'Ringkasan dua',
        estimatedMinutes: 18,
        isSample: false,
      },
    ]);
    expect(queries[0]?.sql).toContain('"is_published"');
    expect(queries[0]?.params).toContain('fokus-dalam');
    noContent(queries);
  });

  it('never returns an unpublished Original', async () => {
    const { database, queries } = createRecordingDatabase([[]]);

    await expect(getPublishedOriginalBySlug('fokus-dalam', database)).resolves.toBeNull();
    expect(queries).toHaveLength(1);
    expect(queries[0]?.params).toContain(true);
  });

  it('rejects a malformed slug without querying', async () => {
    const { database, queries } = createRecordingDatabase([]);

    await expect(getPublishedOriginalBySlug('   ', database)).resolves.toBeNull();
    expect(queries).toHaveLength(0);
  });
});

describe('resolveOriginalCoverUrl', () => {
  it('is null without a public storage base or key', () => {
    expect(resolveOriginalCoverUrl(null)).toBeNull();
    expect(resolveOriginalCoverUrl('covers/a.jpg')).toBeNull();
  });

  it('joins the public base and key without duplicate slashes', () => {
    const previous = process.env.S3_PUBLIC_URL;
    process.env.S3_PUBLIC_URL = 'https://cdn.example.test/';
    try {
      expect(resolveOriginalCoverUrl('/covers/a.jpg')).toBe(
        'https://cdn.example.test/covers/a.jpg',
      );
    } finally {
      if (previous === undefined) delete process.env.S3_PUBLIC_URL;
      else process.env.S3_PUBLIC_URL = previous;
    }
  });
});
