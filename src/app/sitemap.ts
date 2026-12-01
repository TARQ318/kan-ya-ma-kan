import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';
import { cachedBookSlugs, cachedSections } from '@/lib/library/cached';
import { cachedReadableSlugs } from '@/lib/reading/cached';

/** Every public, published page search engines should know about. Drafts never appear. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.BETTER_AUTH_URL.replace(/\/$/, '');
  const [sections, books, readable] = await Promise.all([cachedSections(), cachedBookSlugs(), cachedReadableSlugs()]);
  const url = (path: string) => `${base}${path}`;

  return [
    { url: url('/'), changeFrequency: 'daily', priority: 1 },
    { url: url('/sections'), changeFrequency: 'weekly', priority: 0.8 },
    ...sections.map((s) => ({ url: url(`/sections/${s.slug}`), changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...books.map((slug) => ({ url: url(`/books/${slug}`), changeFrequency: 'monthly' as const, priority: 0.8 })),
    ...readable.map((slug) => ({ url: url(`/read/${slug}/1`), changeFrequency: 'monthly' as const, priority: 0.6 })),
    ...['/about', '/contact', '/privacy', '/terms'].map((path) => ({ url: url(path), changeFrequency: 'yearly' as const, priority: 0.3 })),
  ];
}
