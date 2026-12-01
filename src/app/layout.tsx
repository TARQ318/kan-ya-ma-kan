import type { Metadata } from 'next';
import { Amiri } from 'next/font/google';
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
    <html lang="ar" dir="rtl" className={`${amiri.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-sand text-earth font-sans">{children}</body>
    </html>
  );
}
