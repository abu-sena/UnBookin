import type { MetadataRoute } from 'next';
import { listPublishedOriginals } from '@/lib/originals/queries';

/** Landing + legal placeholders (E0-01 AC3) and published Originals (E13-01). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://unbookin.com';
  const lastModified = new Date();
  const base: MetadataRoute.Sitemap = [
    { url: `${appUrl}/`, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${appUrl}/originals`, lastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${appUrl}/syarat`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${appUrl}/privasi`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${appUrl}/hak-cipta`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
  ];

  let originals: MetadataRoute.Sitemap = [];
  try {
    const items = await listPublishedOriginals();
    originals = items.map((item) => ({
      url: `${appUrl}/originals/${item.slug}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.6,
    }));
  } catch {
    // A database hiccup must not break the legal/landing sitemap entries.
    originals = [];
  }

  return [...base, ...originals];
}
