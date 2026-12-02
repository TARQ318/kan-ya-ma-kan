import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  const base = env.BETTER_AUTH_URL.replace(/\/$/, '');
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/my', '/api', '/auth', '/admin', '/dev'] },
    sitemap: `${base}/sitemap.xml`,
  };
}
