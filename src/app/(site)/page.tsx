import Link from 'next/link';
import { Suspense } from 'react';
import { BookGrid } from '@/components/books/BookGrid';
import { IntroScene } from '@/components/home/IntroScene';
import { ReadingChild } from '@/components/home/ReadingChild';
import { GuestReadingCards } from '@/components/reading/GuestReadingCards';
import { HomeReadingCards } from '@/components/reading/HomeReadingCards';
import { getSession } from '@/lib/auth/session';
import { SectionChips } from '@/components/site/SectionChips';
import { cachedFeaturedBooks } from '@/lib/library/cached';
import { SEARCH_MAX_LENGTH } from '@/lib/library/search';
import { db } from '@/lib/db/client';
import { cachedReadableCards } from '@/lib/reading/cached';
import { getMyLibrary } from '@/lib/reading/library';

export default function Home() {
  return (
    <>
      <IntroScene />
      <main className="flex-1">
        <Hero />
        <Suspense fallback={null}>
          <ReadingCards />
        </Suspense>
        <NewArrivals />
        <section className="mx-auto mt-16 flex w-full max-w-6xl flex-col-reverse items-center gap-8 px-4 sm:px-6 md:flex-row md:items-end md:justify-between">
          <ReadingChild className="-mb-16 md:me-8" />
          <Suspense fallback={null}>
            <GuestInvite />
          </Suspense>
        </section>
      </main>
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(255,250,235,.75),transparent_55%)]"
      />
      <div className="relative mx-auto w-full max-w-6xl px-4 pt-10 pb-6 sm:px-6 md:pt-16">
        <h1 className="text-5xl leading-tight font-bold motion-safe:animate-rise sm:text-6xl md:text-7xl">لكل كتابٍ حكاية</h1>
        <p
          className="mt-3 max-w-[34em] text-xl leading-loose text-earth-soft motion-safe:animate-rise sm:text-2xl sm:leading-loose"
          style={{ animationDelay: '120ms' }}
        >
          سِيَر وقصص نافعة من التاريخ، وملاحم قديمة، وكتب في الثقافة الدينية. تقرأها هنا مباشرة، مجانًا.
        </p>

        <form
          action="/search"
          role="search"
          className="mt-6 flex max-w-xl overflow-hidden rounded-xl border-[1.5px] border-[#C9A877] bg-sand-light shadow-sm focus-within:border-ochre motion-safe:animate-rise"
          style={{ animationDelay: '240ms' }}
        >
          <label htmlFor="home-search" className="sr-only">
            ابحث في المكتبة
          </label>
          <input
            id="home-search"
            name="q"
            type="search"
            maxLength={SEARCH_MAX_LENGTH}
            placeholder="ابحث عن حكاية أو كتاب أو مؤلف"
            className="min-w-0 flex-1 bg-transparent px-4 py-3 text-xl placeholder:text-[#7A6248] focus:outline-none"
          />
          <button type="submit" className="cursor-pointer bg-ochre px-6 text-xl font-bold text-[#FFF6E6] hover:bg-[#7E4524] sm:px-8">
            ابحث
          </button>
        </form>

        <div className="mt-6 motion-safe:animate-rise" style={{ animationDelay: '360ms' }}>
          <SectionChips />
        </div>
      </div>
    </section>
  );
}

async function NewArrivals() {
  const books = await cachedFeaturedBooks();
  return (
    <section aria-labelledby="new-arrivals" className="mx-auto mt-10 w-full max-w-6xl px-4 sm:px-6">
      <div className="mb-6 flex items-end justify-between gap-4 border-b-2 border-[#D9C29A] pb-3">
        <h2 id="new-arrivals" className="text-3xl font-bold sm:text-4xl">
          وصل حديثًا
        </h2>
        <Link href="/sections" className="text-lg text-ochre-ink hover:underline hover:underline-offset-4">
          تصفّح كل الأقسام
        </Link>
      </div>
      <BookGrid books={books} />
    </section>
  );
}

/** «كمّل من حيث وقفت» and the streak: from the account, or from this browser for guests. */
async function ReadingCards() {
  const session = await getSession();
  if (!session) return <GuestReadingCards cards={await cachedReadableCards()} />;
  const lib = await getMyLibrary(db, session.user.id, new Date());
  return <HomeReadingCards book={lib.continueReading[0] ?? null} streak={lib.streak.current} today={lib.today} />;
}

/** Signed-out visitors only (spec §6: reading needs no account). */
async function GuestInvite() {
  const session = await getSession();
  if (session) return null;
  return (
    <div className="w-full max-w-md rounded-2xl border border-[#D9C29A] bg-sand-light p-6 shadow-sm">
      <p className="text-2xl leading-relaxed font-bold">اقرأ بدون حساب، وسجّل متى ما حبيت عشان نحفظ لك مكانك</p>
      <p className="mt-2 text-lg text-earth-soft">بحساب مجاني ترجع لنفس الصفحة اللي وقفت عندها، من أي جهاز.</p>
      <Link
        href="/auth/sign-up"
        className="mt-4 inline-flex rounded-full bg-ochre px-6 py-2 text-xl font-bold text-[#FFF6E6] hover:bg-[#7E4524]"
      >
        أنشئ حسابك
      </Link>
    </div>
  );
}
