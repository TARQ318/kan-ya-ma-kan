import { setDailyGoalAction } from '@/app/(site)/my/actions';
import { dayCount, pageCount } from '@/lib/arabic/plural';
import { DAILY_GOALS, type MyLibrary } from '@/lib/reading/library';

const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const dayName = (day: string) => DAY_NAMES[new Date(`${day}T00:00:00Z`).getUTCDay()];

/**
 * The reading streak (days in a row with at least one page), today against the daily goal,
 * and the last seven days. Missing the goal never breaks the streak.
 */
export function StreakCard({ streak, today, week }: Pick<MyLibrary, 'streak' | 'today' | 'week'>) {
  const todayShare = Math.min(today.pages / today.goal, 1);
  return (
    <section aria-labelledby="streak-title" className="rounded-2xl bg-sand-light p-6">
      <h2 id="streak-title" className="text-2xl font-bold">
        سلسلة القراءة
      </h2>

      <div className="mt-4 flex items-center gap-4">
        <svg viewBox="0 0 24 24" className={`size-14 shrink-0 ${streak.current ? 'text-ochre' : 'text-clay'}`} aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2c.6 3.2-1 5.1-2.6 6.9C7.9 10.6 6.5 12.2 6.5 15a5.5 5.5 0 0 0 11 0c0-2.4-1.2-4.2-2.4-5.6-.2 1.3-.8 2.3-1.8 2.9.3-3.6-.6-7.5-1.3-10.3Z"
          />
        </svg>
        <div>
          {streak.current ? (
            <>
              <p className="text-3xl font-bold">{dayCount(streak.current)}</p>
              <p className="text-lg text-earth-soft">قراءة متواصلة</p>
            </>
          ) : (
            <>
              <p className="text-2xl font-bold">ابدأ سلسلتك اليوم</p>
              <p className="text-lg text-earth-soft">صفحة وحدة باليوم تكفي عشان ما تنقطع.</p>
            </>
          )}
          {streak.longest > streak.current && <p className="text-base text-earth-soft">أطول سلسلة: {dayCount(streak.longest)}</p>}
        </div>
      </div>

      <p className="mt-5 text-lg">
        اليوم: {today.pages} من {pageCount(today.goal)}
      </p>
      <div
        role="progressbar"
        aria-label="هدف اليوم"
        aria-valuemin={0}
        aria-valuemax={today.goal}
        aria-valuenow={Math.min(today.pages, today.goal)}
        className="mt-1 h-2 overflow-hidden rounded-full bg-sand"
      >
        <div className="h-full rounded-full bg-ochre" style={{ width: `${todayShare * 100}%` }} />
      </div>
      <p className="mt-2 text-base text-earth-soft">الصفحة تنحسب لما تبقى عليها 15 ثانية وأنت تقرأ.</p>

      <ol aria-label="آخر 7 أيام" className="mt-5 flex justify-between gap-1">
        {week.map((d) => (
          <li key={d.day} className="flex flex-col items-center gap-1 text-sm text-earth-soft">
            <span
              aria-hidden="true"
              className={`size-7 rounded-full border-2 ${
                d.pages >= today.goal ? 'border-ochre bg-ochre' : d.pages > 0 ? 'border-ochre bg-clay' : 'border-clay bg-transparent'
              }`}
            />
            <span aria-hidden="true">{dayName(d.day).replace(/^ال/, '')}</span>
            <span className="sr-only">
              {dayName(d.day)}: {d.pages ? pageCount(d.pages) : 'ما فيه قراءة'}
            </span>
          </li>
        ))}
      </ol>

      <form action={setDailyGoalAction} className="mt-6">
        <fieldset>
          <legend className="text-lg font-bold">هدفي اليومي</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {DAILY_GOALS.map((n) => (
              <button
                key={n}
                type="submit"
                name="pages"
                value={n}
                aria-pressed={today.goal === n}
                className="cursor-pointer rounded-full border-[1.5px] border-ochre px-4 py-1 text-lg text-ochre-ink hover:bg-sand aria-pressed:bg-ochre aria-pressed:font-bold aria-pressed:text-[#FFF6E6]"
              >
                {pageCount(n)}
              </button>
            ))}
          </div>
        </fieldset>
      </form>
    </section>
  );
}
