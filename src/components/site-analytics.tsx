'use client';

import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { privateView } from '@/lib/analytics/private-view';

/** Vercel's cookieless visitor count and real-user speed. Rendered only on the live site. */
export function SiteAnalytics() {
  return (
    <>
      <Analytics beforeSend={privateView} />
      <SpeedInsights beforeSend={privateView} />
    </>
  );
}
