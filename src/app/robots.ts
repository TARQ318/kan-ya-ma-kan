import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  const base = env.BETTER_AUTH_URL.replace(/\/$/, '');
  return {
    rules: {
      userAgent: '*',
      // Each book's first page stands for it in search; the thousands of pages after it would only cost
      // Vercel's free Fast Origin Transfer (10 GB a month). The longer, more specific Allow wins over /read/.
      allow: ['/', '/read/*/1$'],
      disallow: ['/read/', '/my', '/api', '/auth', '/admin', '/dev'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
