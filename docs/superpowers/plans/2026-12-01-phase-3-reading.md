# Phase 3: Reading — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anyone can read a book page by page in a calm Arabic reader. Guests keep their place and streak in the browser and are invited to sign up after 10 pages. Account holders get «كمّل من حيث وقفت» on any device, a daily streak and goal, shelves, and a yearly challenge in «مكتبتي».

**Architecture:** Chapter text is split once into fixed ~250-word pages and stored in Postgres (`chapter_texts`, one row per chapter with a `pages` array). The reader is a static-first route, `/read/[slug]/[page]`: the server renders the page text from a cached per-chapter read (`'use cache'`, tag `book:<slug>`), so pages are rendered once and then served from cache. A small client island handles the 15-second read timer, local progress, batched sync, keyboard navigation and display preferences. Account progress goes through two JSON route handlers (`/api/reading/progress`, `/api/reading/import`) that call plain, tested functions taking `db`.

**Tech Stack:** Phase 1–2 stack. No new runtime dependencies.

**Spec:** [docs/superpowers/specs/2026-12-01-kan-ya-ma-kan-design.md](../specs/2026-12-01-kan-ya-ma-kan-design.md) §6 (accounts and daily return), §8 (`/read`, `/my`), §10 (data), §11 (load), §13 (tests).

**Decision (deviates from spec §10/§11, reversible):** chapter text lives in Postgres instead of R2. R2 needs a payment card, and the owner wants a free launch. 24 books fit easily within Neon's free 1 GB, and every chapter is read through one function (`chapterPages`), so moving to R2 later changes only that function. `chapters.text_key` becomes nullable: null means "text is in `chapter_texts`".

## Global Constraints

- Everything in the phase 1 and 2 Global Constraints still holds: Arabic RTL copy, Amiri only, the sand/earth tokens (ochre text uses `text-ochre-ink`), no emoji, published books only, and axe with no serious or critical issues at 375 px and 1280 px.
- A page is a fixed unit of **about 250 words**, not a screen page.
- A page counts as **read** when it stays visible in the reader for **at least 15 seconds** (time while the tab is hidden does not count). Fast flipping counts nothing.
- A **streak day** is any day with **at least 1** page read. The day is computed in **Asia/Riyadh** (UTC+3, no DST). The daily goal defaults to **10 pages**; missing it never breaks the streak.
- Guests: progress and streak live in `localStorage`. On sign-in/up they merge into the account: **the furthest page per book, and the union of reading days**.
- The sign-up invitation appears after **10 read pages**, says exactly «سجّل عشان تحفظ مكانك وسلسلتك», and can be closed.
- Account progress is sent **batched: every 30 s or on chapter change** (and on page hide), never per page turn.
- The reader offers a chapter list, three font sizes and a night mode. Arabic pages turn right-to-left: «التالية» is on the left, and ArrowLeft goes to the next page.

## Review Focus

1. **A page number that isn't a page** (`/read/x/0`, `/read/x/abc`, `/read/x/99999`, `/read/x/1.5`): the reader shows the not-found page (or page 1 for `0`), and never a 500. Pinned in Task 3.
2. **Tampered or hostile progress requests** (no session, another site's Origin, an unpublished slug, `counted: 1e9`, `page` beyond `pageCount`): the request is rejected or clamped, and nothing is written for another user. Pinned in Task 6.
3. **Midnight in Riyadh.** Pages read at 23:59 and 00:01 Riyadh time (20:59 and 21:01 UTC) fall on two days. Yesterday-only reading keeps the streak alive today, and a one-day gap breaks it. Pinned in Task 6.
4. **Broken or foreign localStorage** (an old version, hand-edited JSON, `localStorage` throwing in private mode): the reader still works, progress resets quietly, and nothing crashes. Pinned in Task 4.
5. **The same account on two devices.** The newest position wins for «كمّل من حيث وقفت». A book once finished stays finished. A guest import repeated twice changes nothing the second time. Pinned in Tasks 6 and 7.

---

## File Structure

```
drizzle/0001_*.sql                          chapter_texts table; chapters.text_key nullable
src/lib/reading/paginate.ts                 paginate(text) → pages of ~250 words
src/lib/reading/chapters.ts                 saveChapters(db, bookId, chapters)  (used by tests, demo script, phase 5)
src/lib/reading/queries.ts                  getReadableBook, getReaderPage, chapterPages
src/lib/reading/cached.ts                   cachedReadableBook, cachedReaderPage
src/lib/reading/day.ts                      riyadhDay(date)
src/lib/reading/streak.ts                   computeStreak(days, today)
src/lib/reading/timer.ts                    createPageTimer(...)  (pure, injectable clock)
src/lib/reading/local-store.ts              guest progress in localStorage (versioned, zod-validated)
src/lib/reading/progress.ts                 recordProgress(db, userId, input, now)
src/lib/reading/import.ts                   importGuestProgress(db, userId, data, now)
src/lib/reading/library.ts                  getMyLibrary(db, userId, now), setDailyGoal, setYearlyChallenge, toggleShelf
src/lib/http/same-origin.ts                 assertSameOrigin(request)
src/app/api/reading/progress/route.ts, src/app/api/reading/import/route.ts
src/app/(site)/read/[slug]/page.tsx         resume → redirect to the right page
src/app/(site)/read/[slug]/[page]/page.tsx  the reader
src/components/reader/{ReaderControls,ReaderIsland,ChapterMenu,SignUpNudge,EndOfBook}.tsx
src/components/reading/{ContinueReading,StreakCard,GuestReadingCards,ShelfControls,LocalProgressSync}.tsx
src/app/(site)/my/page.tsx                  مكتبتي (rewritten) + actions.ts
scripts/demo-text.ts                        dev only: sample text («نص تجريبي») for one book
tests/unit/{paginate,day,streak,timer,local-store}.test.ts
tests/integration/{chapters,reader-queries,progress,import,library}.test.ts
tests/e2e/{reader,reading-progress,nudge,import,my-library}.spec.ts, tests/e2e/helpers/reader-book.ts
```

---

### Task 1: Pages: splitting text and storing chapters

**Files:** Migration via `npm run db:generate` after editing `src/lib/db/schema/library.ts`; create `src/lib/reading/paginate.ts`, `src/lib/reading/chapters.ts`. Tests: `tests/unit/paginate.test.ts`, `tests/integration/chapters.test.ts`.

**Interfaces:**
- Produces: table `chapter_texts (chapter_id integer primary key references chapters(id) on delete cascade, pages jsonb not null)` holding `string[]`; `chapters.text_key` nullable.
- Produces: `paginate(text: string, wordsPerPage = 250): string[]`. Paragraphs are separated by blank lines and stay whole when possible. A page is closed once it reaches `wordsPerPage`, never exceeds `wordsPerPage * 1.4` unless a single sentence is longer, and splits an over-long paragraph at sentence ends (`.` `؟` `!` `؛`), then at words. Within a page, paragraphs are joined with `\n\n`. Whitespace-only input gives `[]`.
- Produces: `saveChapters(db: Db, bookId: number, chapters: { title: string; text: string }[]): Promise<{ pageCount: number }>`. In one transaction it replaces the book's chapters and texts, numbers pages globally from 1 (`firstPage`/`lastPage`), and sets `books.page_count`.

- [ ] **Step 1: Write the failing tests.** Unit: 600 words in 6 paragraphs → 3 pages, each ≤ 350 words, with all words kept in order. One 900-word paragraph with no punctuation → 4 pages. Arabic punctuation splits a long paragraph between sentences. `''` and `'  \n\n '` → `[]`. Integration (PGlite + seed): saving two chapters of 600 and 300 words on `kalila-wa-dimna` gives chapter 1 pages 1–3 and chapter 2 pages 4–5, `pageCount` 5, and `books.page_count = 5`. Saving again with one chapter leaves exactly one chapter and one `chapter_texts` row.
- [ ] **Step 2:** Run `npx vitest run tests/unit/paginate.test.ts tests/integration/chapters.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement, generate the migration (`npm run db:generate`), and check the SQL only adds the table and drops the NOT NULL.
- [ ] **Step 4:** Run the tests: PASS. Run `npm run db:migrate` against Neon. Commit: `feat: fixed ~250-word pages stored per chapter`.

### Task 2: Reader data, cached

**Files:** Create `src/lib/reading/queries.ts`, `src/lib/reading/cached.ts`. Test: `tests/integration/reader-queries.test.ts`.

**Interfaces:**
- Consumes: `saveChapters`, the `isPublished` and `cardFields` exports of `src/lib/library/queries.ts`.
- Produces:
  - `type TocEntry = { position: number; title: string; firstPage: number; lastPage: number }`
  - `type ReadableBook = BookCardData & { id: number; pageCount: number; sourceName: string | null; sourceUrl: string | null; license: string | null; attributionText: string | null; toc: TocEntry[] }`
  - `getReadableBook(db, slug): Promise<ReadableBook | null>`: published, with `pageCount > 0` only.
  - `chapterPages(db, chapterId): Promise<string[]>`: the only place that knows where text lives.
  - `getReaderPage(db, slug, page: number): Promise<{ book: ReadableBook; chapter: TocEntry; text: string; page: number } | null>`: null for non-integer pages or pages outside `1…pageCount`.
  - Cached wrappers `cachedReadableBook(slug)` and `cachedReaderPage(slug, page)`, with `cacheLife('days')` and tags `library` + `book:<slug>`. `cachedReaderPage` reads through a per-chapter cached `chapterPages`, so 250 pages of one chapter share one DB read.
- [ ] **Step 1: Write the failing tests:** page 4 returns chapter 2 and its first page's text. Page 0, 6, `NaN` and `1.5` → null. A draft book with text → null. A published book with no text → `getReadableBook` null.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: reader queries with per-chapter caching`.

### Task 3: The reader — a focused, book-like page

**Owner requirement (2026-12-01):** reading must feel like holding a real book. Nothing distracts: no site header, no footer, no cards. Progress saves the moment the reader leaves, with no save button.

**Files:** Create `src/app/(reader)/layout.tsx` (no site header or footer), `src/app/(reader)/read/[slug]/[page]/page.tsx`, `src/app/(reader)/read/[slug]/page.tsx`, `src/components/reader/{ReaderControls,ChapterMenu,EndOfBook}.tsx`, `scripts/demo-text.ts`, `tests/e2e/helpers/reader-book.ts`. Modify `src/app/(site)/books/[slug]/page.tsx` («اقرأ الآن» becomes a link to `/read/<slug>` when `pageCount > 0`), `tests/e2e/global-setup.ts` and `global-teardown.ts`. Test: `tests/e2e/reader.spec.ts`.

**Interfaces:**
- Consumes: `cachedReadableBook`, `cachedReaderPage`, `saveChapters`.
- Produces: the route `/read/<slug>/<page>`. `generateStaticParams` returns page 1 of every readable book; other pages render on first visit and are then cached. `/read/<slug>` redirects to `/read/<slug>/1` (Task 4 adds resume). The page renders inside `<Suspense>` as a single sheet of paper (background `#FBF4E4`, max width 38rem, centred, soft shadow, generous margins). A running head carries the chapter title, then the page text follows (paragraphs as `<p>`, justified, first-line indent), with the page number centred at the foot like a printed book. A slim top bar holds «‹ الكتاب» (back to `/books/<slug>`), the book title as the h1 (small), and the controls. A 2 px progress line sits under it. Below the sheet are links «السابقة» (`rel="prev"`, right) and «التالية» (`rel="next"`, left). On touch screens, tapping the left or right third of the sheet turns the page. «صفحة N من M» is the accessible name of the progress line. The last page shows `<EndOfBook>` («خلصت الكتاب!», the «المصدر والرخصة» block from the book page, and «كتب مشابهة»). Title: `<book> · صفحة N · كان يا ما كان`, `robots: noindex` except page 1.
- Produces: `<ReaderControls>` (client): a chapter menu (`<details>` with `aria-label="الفصول"`), «حجم الخط» with three sizes (20/24/28 px, line-height 2), and «الوضع الليلي» (background `#1F1912`, text `#EADBC0`). Preferences live in `localStorage['kymk:reader-prefs']`. ArrowLeft and ArrowRight navigate (left = next).
- Produces: `READER_BOOK` in `tests/e2e/helpers/reader-book.ts`: slug `e2e-reader-book`, title «كتاب القارئ التجريبي», section `epics`, three chapters of 4, 4 and 4 pages (12 pages; > 10 for the nudge), each page starting «الصفحة <n>». Global setup inserts it published through `saveChapters`, and teardown deletes it. (The web server builds before global setup runs, so this book never enters prerendered lists.)
- Produces: `scripts/demo-text.ts <slug>` adds three short chapters of plainly labelled sample text («نص تجريبي للعرض فقط») to a book, so the owner can try the reader locally. It refuses to run when `VERCEL_ENV=production`.

- [ ] **Step 1: Write the failing e2e tests:** the book page's «اقرأ الآن» goes to `/read/e2e-reader-book`, which lands on page 1. «التالية» goes to 2, then «السابقة» back to 1. ArrowLeft goes to 2. The chapter menu jumps to chapter 3 (page 9). Font size and night mode survive a reload. Page 12 shows «خلصت الكتاب!» and the source block. `/read/e2e-reader-book/99999`, `/abc` and `/1.5` show the not-found page; `/0` redirects to `/1`. *(Review Focus 1)* An unreadable book (`kalila-wa-dimna` with no text) → not found. The book page of a book without text still shows the disabled «اقرأ الآن» «قريبًا».
- [ ] **Step 2:** FAIL. **Step 3:** Implement. Each prev/next `<Link>` prefetches. **Step 4:** PASS, plus manual reading at 375 and 1280, in day and night mode, checking that nothing but the page draws the eye. Commit: `feat: the reader`.

### Task 4: Read timer, guest progress and resume

**Files:** Create `src/lib/reading/{day,timer,local-store}.ts`, `src/components/reader/ReaderIsland.tsx`. Modify the reader page (mount the island) and `/read/[slug]` (resume). Tests: `tests/unit/{day,timer,local-store}.test.ts`, `tests/e2e/reading-progress.spec.ts`.

**Interfaces:**
- Produces: `riyadhDay(date: Date): string` (`YYYY-MM-DD` in UTC+3).
- Produces: `createPageTimer({ thresholdMs = 15_000, now = Date.now, onCounted }): { show(page: number): void; hide(): void; dispose(): void }`. `show` starts timing a page and `hide` pauses (tab hidden). `onCounted(page)` fires once per page per mount, when its visible time reaches 15 s, including when the reader leaves it after ≥ 15 s.
- Produces, in `local-store.ts` (key `kymk:progress`, `{ v: 1, books: Record<slug, { page: number; pageCount: number; at: string }>, days: Record<YYYY-MM-DD, number>, readTotal: number, importedFor?: string }`): `loadLocal()`, `setLocalPosition(slug, page, pageCount, now)`, `addLocalRead(now)` (adds 1 to `days[riyadhDay(now)]` and `readTotal`), and `markImported(userId)`. Invalid or unknown-version data, and any storage exception, behave as empty storage *(Review Focus 4)*.
- Produces: `<ReaderIsland slug page pageCount chapterPosition signedIn />` (client). It runs the timer, calls `setLocalPosition` **as soon as a page opens** (so leaving at any moment keeps the place), calls `addLocalRead` on count, and pauses on `visibilitychange`. On `pagehide`, and when the tab becomes hidden, it credits a page whose visible time already reached 15 s. The reader page mounts it in **its own** `<Suspense fallback={null}>`, whose async wrapper reads the session to pass `signedIn`. That keeps the session out of the page text, which stays in the cached static shell.
- Resume: `/read/<slug>` for a guest is a tiny client page that reads `loadLocal().books[slug]` and `router.replace`s to that page, or page 1. It shows «نكمّل من الصفحة N…» meanwhile.

- [ ] **Step 1: Write the failing tests.** Unit: `riyadhDay` maps `2026-12-01T20:59Z` → `2026-12-01` and `21:00Z` → `2026-12-02`. The timer counts at exactly 15 000 ms of visible time, not at 14 999. Hidden time doesn't count. Two pages flipped at 5 s each count nothing. `loadLocal` returns empty for `'{bad json'`, `{v: 99}` and a throwing `localStorage`. e2e (Playwright `page.clock`): stay 15 s on page 1 → `readTotal` 1. Flip pages 2–4 quickly → still 1. Leave and open `/read/e2e-reader-book` → lands on the last page viewed.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: page timer, guest progress and resume`.

### Task 5: The sign-up invitation after 10 pages

**Files:** Create `src/components/reader/SignUpNudge.tsx`. Modify `ReaderIsland`. Test: `tests/e2e/nudge.spec.ts`.

**Interfaces:**
- Consumes: `loadLocal().readTotal`, and `ReaderIsland`'s `signedIn` prop (Task 4).
- Produces: for guests, when `readTotal` reaches 10, a non-blocking `role="dialog"` card, `aria-labelledby` set to its heading «سجّل عشان تحفظ مكانك وسلسلتك». It has a link «أنشئ حسابك» → `/auth/sign-up?next=/read/<slug>/<page>`, and a button «لاحقًا». Closing it stores `kymk:nudge-dismissed-at`, and it stays closed for 14 days. Escape closes it. Focus moves to the card once and returns to the page on close.
- [ ] **Step 1: Write the failing e2e tests:** a guest who reads 10 pages (clock) sees the card. «لاحقًا» hides it, and it stays hidden after a reload. «أنشئ حسابك» carries the `next` back to the current page. A signed-in reader never sees it.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: sign-up invitation after 10 read pages`.

### Task 6: Account progress, streak and the progress API

**Files:** Create `src/lib/reading/{streak,progress}.ts`, `src/lib/http/same-origin.ts`, `src/app/api/reading/progress/route.ts`. Modify `ReaderIsland` (batched sync) and `/read/[slug]` (resume from the account). Tests: `tests/unit/streak.test.ts`, `tests/integration/progress.test.ts`, `tests/e2e/reading-progress.spec.ts` (extend).

**Interfaces:**
- Produces: `computeStreak(days: string[], today: string): { current: number; longest: number }`. A run ending today or yesterday is alive.
- Produces: `recordProgress(db, userId, input: { slug: string; page: number; counted: number }, now: Date): Promise<'ok' | 'not-found'>`. `counted` is clamped to `0…20` and `page` to `1…pageCount`. It upserts `reading_progress` (page = this write, percent = page / pageCount), adds `counted` to `daily_activity[riyadhDay(now)]`, puts the book on the `reading` shelf, and on the last page moves it to `finished` (removing `reading`). A finished book is never un-finished.
- Produces: `POST /api/reading/progress` with JSON `{ slug, page, counted }` (zod). It returns 401 without a session and 403 when `assertSameOrigin` fails (the Origin must equal `BETTER_AUTH_URL`). It returns 404 for unknown or unreadable books and 204 when saved. `ReaderIsland` (signed in) sends the latest position plus the counted pages since the last send, every 30 s, on chapter change, and on `pagehide` (via `navigator.sendBeacon`).
- Resume for accounts: `/read/<slug>` redirects on the server to the saved page.

- [ ] **Step 1: Write the failing tests.** Unit: streaks for `[today]` → 1, `[yesterday, day before]` → 2 (alive), a gap 2 days ago → 0 current, and the longest run kept. Riyadh boundaries via `riyadhDay`. *(Review Focus 3)* Integration: two writes on the same book, newest wins. `counted: 1e9` adds 20. `page: 9999` clamps. An unpublished slug → `'not-found'` and no row. The last page sets `finished`, and a later write on page 1 keeps `finished`. *(Review Focus 2, 5)* e2e: the API without a session → 401 and with `Origin: https://evil.example` → 403. A signed-in reader reads 2 pages (clock), and after the 30 s flush, `/read/e2e-reader-book` from a fresh context resumes there.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: account reading progress and streaks`.

### Task 7: Guest progress joins the account

**Files:** Create `src/lib/reading/import.ts`, `src/app/api/reading/import/route.ts`, `src/components/reading/LocalProgressSync.tsx`. Modify `src/components/site/Header.tsx` (mount the sync inside the signed-in branch). Tests: `tests/integration/import.test.ts`, `tests/e2e/import.spec.ts`.

**Interfaces:**
- Produces: `importGuestProgress(db, userId, data: { books: { slug: string; page: number }[]; days: { day: string; pages: number }[] }, now: Date): Promise<{ books: number; days: number }>`. Zod caps: ≤ 500 books and ≤ 800 days. Days must fall within the last 730 days and not after tomorrow, with 1–1000 pages. Unknown or unreadable slugs are skipped. Merge rule: `page = greatest(existing, imported)`, `pages_read = greatest(existing, imported)` per day. It is idempotent *(Review Focus 5)*.
- Produces: `POST /api/reading/import`, with the same auth and origin rules as Task 6. `<LocalProgressSync userId />` (client) posts once when local data exists and `importedFor !== userId`, then calls `markImported(userId)`.
- [ ] **Step 1: Write the failing tests.** Integration: the import merges (max page, union of days). Importing twice gives an identical result. A day 3 years old and a future day are rejected by zod. e2e: a guest reads 3 pages (clock), signs up and verifies through the dev mailbox flow, and `/my` shows «كتاب القارئ التجريبي» at page 3 and a 1-day streak.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: carry guest reading into the new account`.

### Task 8: «مكتبتي»

**Files:** Create `src/lib/reading/library.ts`, `src/app/(site)/my/actions.ts`, `src/components/reading/{ContinueReading,StreakCard}.tsx`. Rewrite `src/app/(site)/my/page.tsx`. Tests: `tests/integration/library.test.ts`, `tests/e2e/my-library.spec.ts`.

**Interfaces:**
- Produces: `getMyLibrary(db, userId, now): Promise<{ continueReading: (BookCardData & { page: number; pageCount: number; percent: number })[]; streak: { current: number; longest: number }; today: { pages: number; goal: number }; week: { day: string; pages: number }[]; shelves: Record<'reading' | 'finished' | 'want' | 'favorite', BookCardData[]>; challenge: { year: number; goal: number | null; finished: number } }>`. Continue reading holds the 3 most recently updated unfinished books. The week covers the last 7 Riyadh days, oldest first. The challenge counts `finished` shelf items created this Riyadh year.
- Produces server actions (zod; session required): `setDailyGoal(pages: 5 | 10 | 20 | 30)`, `setYearlyChallenge(books: 1…365)`, `toggleShelf(slug, shelf: 'want' | 'favorite')`. Each one revalidates `/my`.
- The page shows, in order: «أهلًا <name>», «كمّل من حيث وقفت» (cards with a progress bar and a «كمّل» link to `/read/<slug>`), the streak card (an SVG flame icon, «<n> أيام متواصلة», today vs goal, 7 day dots), the shelves as tabs (`role="tablist"`: «أقرأه الآن» «قرأته» «أريد قراءته» «المفضلة»), and «تحدي <year>». Empty states invite browsing the sections.
- [ ] **Step 1: Write the failing tests.** Integration: the shapes above from seeded progress. A finished book is not in «كمّل». The week has 7 entries with zeros. e2e: after reading (clock and API), `/my` shows the book under «كمّل من حيث وقفت» and «أقرأه الآن». Changing the goal to 20 persists. Setting a challenge of 12 shows «0 من 12».
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: مكتبتي with streak, goal, shelves and challenge`.

### Task 9: Shelves on the book page, and reading cards on the homepage

**Files:** Create `src/components/reading/{ShelfControls,GuestReadingCards}.tsx`. Modify `src/app/(site)/books/[slug]/page.tsx` and `src/app/(site)/page.tsx`. Test: extend `tests/e2e/book.spec.ts`, `tests/e2e/home.spec.ts`.

**Interfaces:**
- Consumes: `toggleShelf`, `getMyLibrary`, `loadLocal`, `computeStreak`.
- Produces: `<ShelfControls slug />` inside `<Suspense>` on the book page (so the page stays static). Signed in: two toggle buttons «أريد قراءته» and «المفضلة» with `aria-pressed`. Guests: a link «سجّل عشان تحفظ الكتاب في رفوفك» → sign-up with `next`.
- Homepage, below the hero: «كمّل من حيث وقفت» (the latest book) and the streak card. These come from the account when signed in (server, in Suspense), or from `loadLocal()` for guests (`<GuestReadingCards>`, client). Nothing renders when there is no progress.
- [ ] **Step 1: Write the failing e2e tests:** a signed-in reader toggles «المفضلة» (`aria-pressed` flips, and it shows in `/my` → «المفضلة»). A guest sees the sign-up link instead. After reading 1 page, the homepage shows «كمّل من حيث وقفت» for guests and for accounts.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: shelf buttons and reading cards on the homepage`.

### Task 10: Gate

**Files:** Extend `tests/e2e/a11y.spec.ts` with `/read/e2e-reader-book/1` (day and night mode), `/read/e2e-reader-book/12` and `/my` (signed in).

- [ ] **Step 1:** Add the pages. **Step 2:** Run the gate and fix what it finds in the owning components. **Step 3:** Run `npm run lint && npm run typecheck && npm test && npm run test:e2e`: all PASS. Read a book end to end by hand at 375 px, as a guest and as an account. Commit: `test: accessibility gate on the reader and مكتبتي`.

### Task 11: الإعدادات (account settings)

**Owner requirement (2026-12-01):** a settings page to see my information, sign out, and delete my account.

**Files:** Create `src/app/(site)/my/settings/page.tsx`, `src/app/(site)/my/settings/actions.ts`, `src/components/account/DeleteAccount.tsx`. Modify `src/lib/auth/index.ts` (enable user deletion) and `/my` (link «الإعدادات»). Test: `tests/e2e/settings.spec.ts`.

**Interfaces:**
- Page `/my/settings` (signed in; otherwise redirect to sign-in with `next`). Title «الإعدادات · كان يا ما كان». It has:
  - «معلوماتي»: name (editable, 2–60 chars), email (read-only), «عضو منذ» (date in Arabic, Riyadh), and «طريقة الدخول» («الإيميل» and/or «Google»).
  - «كلمة المرور» (email accounts only): a link to `/auth/forgot`.
  - «سجّل خروجك» (the existing `SignOutButton`).
  - «احذف حسابي»: a danger zone. A dialog explains that deleting is final and that progress, shelves and streak go with it. It requires typing «احذف حسابي» and, for email accounts, the current password. It uses Better Auth `deleteUser` (enabled in config), then lands on `/` signed out. Cascades remove every reading row.
- Server action `updateName(name)` (zod, session) → revalidates `/my` and `/my/settings`.
- [ ] **Step 1: Write the failing e2e tests:** a signed-in user sees their name and email on `/my/settings`. Changing the name shows on `/my`. «سجّل خروجك» signs out. Deleting needs the exact phrase (a wrong phrase keeps the button disabled) and the password. After deleting, signing in with the same email and password fails with the usual Arabic error. A guest at `/my/settings` is sent to sign-in.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: account settings with sign-out and account deletion`.

## Not in this phase

«حكاية اليوم», `/stories`, reading paths (`/paths`) and their progress move to **phase 4** with the admin that creates their content (moved from phase 3 on 2026-12-01: without content they can't be built or tested honestly). Real book texts and licence checks are phase 5 (PDF downloads were dropped by the owner on 2026-12-01). The k6 load test is phase 6.
