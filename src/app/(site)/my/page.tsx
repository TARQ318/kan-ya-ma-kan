import Link from 'next/link';
import { Suspense } from 'react';
import { ContinueReading } from '@/components/reading/ContinueReading';
import { ShelfTabs } from '@/components/reading/ShelfTabs';
import { StreakCard } from '@/components/reading/StreakCard';
import { bookCount } from '@/lib/arabic/plural';
import { requireUser } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { getMyLibrary, type MyLibrary } from '@/lib/reading/library';
import { setYearlyChallengeAction } from './actions';

export const metadata = { title: 'مكتبتي · كان يا ما كان' };

export default function MyLibraryPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8">
      <Suspense fallback={<LibrarySkeleton />}>
        <Library />
      </Suspense>
    </main>
  );
}

async function Library() {
  const user = await requireUser('/my');
  const lib = await getMyLibrary(db, user.id, new Date());
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-bold">أهلًا {user.name}</h1>
        <Link
          href="/my/settings"
          className="flex items-center gap-2 rounded-full border-[1.5px] border-clay px-4 py-1.5 text-lg font-bold text-earth-soft hover:border-ochre hover:text-ochre-ink"
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
            <path
              fill="currentColor"
              d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.4h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 1.7-1l2.4 1 2-3.4-2-1.6ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z"
              transform="translate(-1 0)"
            />
          </svg>
          الإعدادات
        </Link>
      </div>
      <ContinueReading books={lib.continueReading} />
      <div className="grid gap-6 md:grid-cols-2">
        <StreakCard streak={lib.streak} today={lib.today} week={lib.week} />
        <Challenge challenge={lib.challenge} />
      </div>
      <ShelfTabs shelves={lib.shelves} />
    </div>
  );
}

function Challenge({ challenge }: { challenge: MyLibrary['challenge'] }) {
  const { year, goal, finished } = challenge;
  return (
    <section aria-labelledby="challenge-title" className="rounded-2xl bg-sand-light p-6">
      <h2 id="challenge-title" className="text-2xl font-bold">
        تحدي {year}
      </h2>
      {goal ? (
        <>
          <p className="mt-4 text-3xl font-bold">
            {finished} من {goal}
          </p>
          <p className="text-lg text-earth-soft">خلصت {finished ? bookCount(finished) : 'ولا كتاب للحين'} هالسنة.</p>
          <div
            role="progressbar"
            aria-label={`تحدي ${year}`}
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(finished, goal)}
            className="mt-2 h-2 overflow-hidden rounded-full bg-sand"
          >
            <div className="h-full rounded-full bg-ochre" style={{ width: `${Math.min(finished / goal, 1) * 100}%` }} />
          </div>
        </>
      ) : (
        <p className="mt-4 text-lg text-earth-soft">حدّد كم كتاب تبي تخلص هالسنة، ونعدّ معك.</p>
      )}
      <form action={setYearlyChallengeAction} className="mt-5 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-lg">
          كم كتاب تبي تقرأ هالسنة؟
          <input
            name="books"
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            required
            defaultValue={goal ?? undefined}
            className="w-28 rounded-lg border-[1.5px] border-clay bg-[#FFFBF3] px-3 py-1 text-lg"
          />
        </label>
        <button type="submit" className="cursor-pointer rounded-full bg-ochre px-5 py-1.5 text-lg font-bold text-[#FFF6E6] hover:bg-ochre-ink">
          {goal ? 'غيّر الهدف' : 'ابدأ التحدي'}
        </button>
      </form>
    </section>
  );
}

function LibrarySkeleton() {
  return (
    <div aria-hidden="true" className="flex animate-pulse flex-col gap-10">
      <div className="h-12 w-56 rounded-lg bg-sand-light" />
      <div className="h-40 rounded-2xl bg-sand-light" />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-72 rounded-2xl bg-sand-light" />
        <div className="h-72 rounded-2xl bg-sand-light" />
      </div>
    </div>
  );
}
