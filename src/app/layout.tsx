import type { Metadata } from 'next';
import { Amiri } from 'next/font/google';
import { introGateScript } from '@/components/home/intro-gate';
import './globals.css';

const amiri = Amiri({
  subsets: ['arabic'],
  weight: ['400', '700'],
  variable: '--font-amiri',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'كان يا ما كان',
  description: 'مكتبة عربية مجانية للسيرة والتاريخ والملاحم والأدب. اقرأ مباشرة أو نزّل الكتاب.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // suppressHydrationWarning: the intro gate script may add data-intro before React hydrates.
    <html lang="ar" dir="rtl" className={`${amiri.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Decides, before first paint, whether the first-visit intro plays. */}
        <script dangerouslySetInnerHTML={{ __html: introGateScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-sand text-earth font-sans">{children}</body>
    </html>
  );
}
