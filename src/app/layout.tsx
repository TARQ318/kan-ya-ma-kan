import type { Metadata } from 'next';
import { Amiri } from 'next/font/google';
import { introGateScript } from '@/components/home/intro-gate';
import { readerPrefsScript } from '@/components/reader/reader-prefs';
import { SiteAnalytics } from '@/components/site-analytics';
import './globals.css';

const amiri = Amiri({
  subsets: ['arabic'],
  weight: ['400', '700'],
  variable: '--font-amiri',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'كان يا ما كان',
  description: 'مكتبة عربية مجانية للسيرة والتاريخ والملاحم والأدب، تقرأ كتبها كاملة هنا.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // suppressHydrationWarning: the intro gate script may add data-intro before React hydrates.
    <html lang="ar" dir="rtl" className={`${amiri.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Decides, before first paint, whether the first-visit intro plays. */}
        <script dangerouslySetInnerHTML={{ __html: introGateScript }} />
        {/* Applies the reader's font size and night mode before first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: readerPrefsScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-sand text-earth font-sans">
        {children}
        {/* Only the live site counts visits: not local runs, tests or previews. */}
        {process.env.VERCEL_ENV === 'production' && <SiteAnalytics />}
      </body>
    </html>
  );
}
