# Phase 2: Interface — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visitor sees the approved intro scene once, then a real Arabic homepage. From there they can browse the 8 sections, open book pages, and search in Arabic, with or without an account. Sign-in and sign-up offer «تابع كزائر».

**Architecture:** Server Components read published data through a small data-access layer (`src/lib/library/*`) cached with `'use cache'` + `cacheTag`, so pages stay prerendered (spec §11). The intro is a client component that mounts over the prerendered homepage, and is shown only when `localStorage['kymk:intro-seen']` is missing. Search normalises Arabic once in TypeScript (`normalizeArabic`) both when storing `book_search.normalized_text` and when querying, then ranks with `pg_trgm`. No book texts or reader yet (phase 3), so seeded books carry metadata only and their «اقرأ» button reads «قريبًا».

**Tech Stack:** Phase 1 stack, plus `motion@14` (intro and micro-interactions), `@axe-core/playwright@4.14` (accessibility gate), and `tsx@4` (seed script).

**Spec:** [docs/superpowers/specs/2026-12-01-kan-ya-ma-kan-design.md](../specs/2026-12-01-kan-ya-ma-kan-design.md) §5, §6 («تابع كزائر»), §7, §8, §10 (search), §11. Approved look: [docs/design/mockups/approved-intro-and-home.html](../../design/mockups/approved-intro-and-home.html).

## Global Constraints

- Everything in phase 1's Global Constraints still holds: RTL Arabic, Amiri only, the sand/earth tokens, no emoji icons, and Arabic copy.
- Only `status = 'published'` books and paths are ever shown publicly. Drafts and hidden books are a 404.
- The intro runs **once per browser**: auto-open after **2 s** (or on door click), about 2.5 s to the homepage, and a «تخطَّ» button. With `prefers-reduced-motion: reduce` it never plays.
- The intro must not hide the homepage from crawlers or no-JS users. The homepage HTML is prerendered underneath, and the intro is client-only.
- The section page shows 12 books per page. Search shows up to 20 results, and the query is trimmed to 100 characters.
- Every public page passes axe with **no serious or critical** violations, at 375 px and 1280 px.
- The page `<title>` pattern is `<page> · كان يا ما كان`, and every page has a unique `metadata.description`.

## Review Focus

1. **Searching with or without hamza, ta marbuta, alef maqsura or diacritics.** «احمد» finds «أحمد», «مقدمه» finds «مقدمة», and «الأَيّام» finds «الأيام». Pinned in Task 2.
2. **An empty, whitespace-only or 1-letter search.** It shows a friendly prompt, never runs a full-table scan, and never errors. Pinned in Task 8.
3. **A draft book slug typed directly into the URL.** It returns a 404, not the book. Pinned in Tasks 4 and 7.
4. **The intro on a second visit, on a small phone, or with reduced motion.** It never shows again after the first time, never blocks taps when skipped, and never plays with reduced motion. Pinned in Task 5.
5. **A section page number out of range** (`?page=0`, `?page=999`, `?page=abc`). It falls back to page 1 or shows an empty-state, never a 500. Pinned in Task 6.

---

## File Structure

```
src/lib/arabic/normalize.ts            normalizeArabic()
src/lib/library/queries.ts             listSections, getSection, getSectionBooks, getBook, relatedBooks, featuredBooks
src/lib/library/search.ts              searchBooks()
src/lib/library/search-text.ts         searchTextFor(book) → normalized blob stored in book_search
scripts/seed.ts                        idempotent seed: 8 sections, authors, ~16 published sample books
src/components/site/Header.tsx         logo, nav, search box, account links / sign-out
src/components/site/Footer.tsx
src/components/site/Crenellations.tsx  the Najdi triangle band
src/components/books/BookCover.tsx     generated SVG cover (section colour + ornament)
src/components/books/BookCard.tsx, BookGrid.tsx
src/components/home/IntroScene.tsx     client: closed library → open → pull-in tunnel → fade
src/components/home/ReadingChild.tsx   the child turning pages
src/app/(site)/layout.tsx              Header + Footer for public pages
src/app/(site)/page.tsx                homepage (moves from src/app/page.tsx)
src/app/(site)/sections/page.tsx, sections/[slug]/page.tsx
src/app/(site)/books/[slug]/page.tsx
src/app/(site)/search/page.tsx
tests/unit/normalize.test.ts, tests/integration/{queries,search,seed}.test.ts
tests/e2e/{home,intro,sections,book,search,guest,a11y}.spec.ts
```

---

### Task 1: Site shell (header, footer, guest-aware account links)

**Files:** Create `src/components/site/{Header,Footer,Crenellations}.tsx` and `src/app/(site)/layout.tsx`. Move `src/app/page.tsx` → `src/app/(site)/page.tsx`, and move `/my` under `(site)`. Test: `tests/e2e/shell.spec.ts` (extend).

**Interfaces:**
- Produces: `<Header />` (async Server Component; reads the session inside `<Suspense>` with a skeleton, so the layout stays prerenderable). Nav items in order: «الأقسام» `/sections`, «البحث» `/search`, then either «مكتبتي» `/my` and the `SignOutButton` (signed in) or «سجّل دخولك» `/auth/sign-in` and «أنشئ حسابك» `/auth/sign-up` (signed out). On ≤ 640 px the nav collapses into a «القائمة» disclosure button (`aria-expanded`).

- [ ] **Step 1: Write the failing e2e tests.** A signed-out visitor to `/` sees links «الأقسام», «البحث», «سجّل دخولك» and «أنشئ حسابك». A signed-in user sees «مكتبتي» and «سجّل خروجك». At 375 px the «القائمة» button toggles `aria-expanded` and reveals the links. The footer contains «كان يا ما كان» and the line «كتب مجانية من التراث العربي».
- [ ] **Step 2:** Run `npx playwright test shell`. Expected: FAIL.
- [ ] **Step 3:** Implement. Use the crenellation band (approved mockup, 16 px, clay on sand) at the top of the header. The auth pages keep their own centered layout (outside `(site)`).
- [ ] **Step 4:** Run `npm run lint && npm run typecheck && npm test && npm run test:e2e`. Expected: all PASS.
- [ ] **Step 5:** Commit: `feat: site header and footer with guest-aware account links`.

### Task 2: Arabic normalisation

**Files:** Create `src/lib/arabic/normalize.ts`. Test: `tests/unit/normalize.test.ts`.

**Interfaces:**
- Produces: `normalizeArabic(text: string): string`. It removes tashkeel (U+064B–U+065F, U+0670) and tatweel (U+0640); maps أ إ آ ٱ → ا, ى → ي, ة → ه, ؤ → و, ئ → ي; converts Arabic-Indic digits ٠–٩ to 0–9; lower-cases Latin; collapses whitespace; and trims.

- [ ] **Step 1: Write the failing tests:** `'أَحْمَد'`→`'احمد'`, `'مقدمة ابن خلدون'`→`'مقدمه ابن خلدون'`, `'إحياء علوم الدين'`→`'احياء علوم الدين'`, `'مُسْتَشْفَى'`→`'مستشفي'`, `'كتـــاب'`→`'كتاب'`, `'رحلة ٢'`→`'رحله 2'`, `'  Ibn   KHALDUN '`→`'ibn khaldun'`, `'سؤال'`→`'سوال'`, `'شاطئ'`→`'شاطي'`. Also check it is idempotent: `normalizeArabic(normalizeArabic(x)) === normalizeArabic(x)` for all the above.
- [ ] **Step 2:** Run `npx vitest run tests/unit/normalize.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement using `String.prototype.replace` with character classes. No dependencies.
- [ ] **Step 4:** Run the tests. Expected: PASS. Commit: `feat: Arabic text normalisation for search`.

### Task 3: Seed data (sections, authors, sample books)

**Files:** Create `scripts/seed.ts` and `src/lib/library/search-text.ts`. Test: `tests/integration/seed.test.ts`.

**Interfaces:**
- Produces: `seed(db: Db): Promise<{ sections: number; authors: number; books: number }>`, exported. It is also a CLI: `npx tsx --env-file=.env.local scripts/seed.ts`. It is idempotent: it upserts by `slug` and rewrites `book_search` rows.
- Produces: `searchTextFor(b: { title: string; author: string; description: string; section: string }): string`, which returns `normalizeArabic` of the four joined by spaces.
- The data is exactly the **8 sections of spec §5** (slug, name, rule, `sortOrder` 1–8, and a distinct `coverColor` per section from the earth palette: `#96552E`, `#5C4128`, `#7A3A2A`, `#4F5B32`, `#2E6E73`, `#8A6D3B`, `#5B3758`, `#3B4A6B`). Each section gets **two** published sample books, taken from spec §5's examples (title, real author, real death year AH/AD, and a 2–3 sentence Arabic description). They carry `sourceName = 'قريبًا'` and `pageCount = 0`. Phase 5 replaces them with verified texts.

- [ ] **Step 1: Write the failing tests** (PGlite):
  - `seed()` returns `{ sections: 8, books: 16 }` and `authors` ≥ 14.
  - Running it twice leaves the counts unchanged.
  - Every book has a `book_search` row equal to `searchTextFor(...)`.
  - Section slugs are exactly `seerah, religious-culture, islamic-history, arab-history, epics, literature, travels, science-thought`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement, then run `npx tsx --env-file=.env.local scripts/seed.ts` against Neon. Expected output: `أقسام: 8 · مؤلفون: N · كتب: 16`.
- [ ] **Step 4:** Commit: `feat: idempotent seed with the eight sections and sample books`.

### Task 4: Data-access layer with caching

**Files:** Create `src/lib/library/queries.ts`. Test: `tests/integration/queries.test.ts`.

**Interfaces:**
- Consumes: `Db`, `seed()`.
- Produces (every function takes `db: Db` as its first parameter; the page wrappers pass the app `db`):
  - `listSections(db): Promise<Section[]>`, ordered by `sortOrder`, with `bookCount` (published only).
  - `getSection(db, slug): Promise<Section | null>`.
  - `getSectionBooks(db, sectionId, page: number): Promise<{ books: BookCardData[]; page: number; pages: number }>`, with 12 per page. An out-of-range or invalid page clamps to 1…pages.
  - `getBook(db, slug): Promise<BookDetail | null>`, published only.
  - `relatedBooks(db, book, limit = 4)`, from the same section, excluding the book itself.
  - `featuredBooks(db, limit = 8)`, newest published first.
  - `BookCardData = { slug; title; authorName; sectionSlug; sectionName; coverColor }`.
- Cached wrappers live in `src/lib/library/cached.ts`. They use `'use cache'`, `cacheLife('hours')`, and `cacheTag('library')` (plus `book:<slug>` / `section:<slug>`), so phase 4's admin can call `revalidateTag`.

- [ ] **Step 1: Write the failing tests** (PGlite + `seed`):
  - Section counts are correct.
  - A draft book's slug returns `null` from `getBook`, and the draft is not counted. *(Review Focus 3)*
  - `getSectionBooks(..., 0 | 999 | NaN)` clamps. *(Review Focus 5)*
  - `relatedBooks` excludes the book itself and other sections.
- [ ] **Step 2:** Run. FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit: `feat: published-only library queries with cache tags`.

### Task 5: Intro scene and homepage

**Files:** Create `src/components/home/{IntroScene,ReadingChild}.tsx`, `src/components/books/{BookCover,BookCard,BookGrid}.tsx`. Modify `src/app/(site)/page.tsx`. Test: `tests/e2e/intro.spec.ts`, `tests/e2e/home.spec.ts`.

**Interfaces:**
- Produces: `<IntroScene />` (client). It renders nothing on the server. On mount it checks `localStorage['kymk:intro-seen']` and `matchMedia('(prefers-reduced-motion: reduce)')`. If either applies it renders nothing. Otherwise it shows the closed library (port the SVG and timings from the approved mockup: auto-open at 2000 ms, dive at +600 ms, tunnel at +1350 ms, done at +2450 ms). It sets `kymk:intro-seen = '1'` when it starts, and on «تخطَّ» or door click. The overlay is `position: fixed`, `role="dialog"` with `aria-label="مشهد الافتتاح"`, and focus starts on the door button. When it finishes it unmounts completely, so it never blocks taps.
- Produces: `<BookCover title author color ornament? size? />`, a pure SVG with `role="img"` and `aria-label="غلاف كتاب <title>"`. The ornament comes from a stable hash of the slug (4 geometric ornaments).
- Homepage, top to bottom:
  1. Hero: «لكل كتابٍ حكاية», the lede from the mockup, and a search form (GET `/search`).
  2. The sections strip: 8 chips linking to `/sections/<slug>`.
  3. «وصل حديثًا»: `featuredBooks` on a shelf.
  4. A guest invitation card for signed-out users: «اقرأ بدون حساب، وسجّل متى ما حبيت عشان نحفظ لك مكانك» with «أنشئ حسابك».
  5. `<ReadingChild />` at the bottom.
  The «حكاية اليوم» and «كمّل من حيث وقفت» cards come in phase 3; render no placeholders for them.

- [ ] **Step 1: Write the failing e2e tests.**
  - First visit shows the dialog «مشهد الافتتاح». Within 6 s it is gone and the hero heading «لكل كتابٍ حكاية» is visible.
  - A reload shows no dialog. *(Review Focus 4)*
  - «تخطَّ» removes it at once, and after that clicking a section chip works.
  - With `page.emulateMedia({ reducedMotion: 'reduce' })` the dialog never appears.
  - The homepage lists 8 section chips and at least 8 books.
  - At 375 px nothing overflows horizontally (`document.documentElement.scrollWidth <= 375`).
- [ ] **Step 2:** Run. FAIL. **Step 3:** Implement with Motion for the door and tunnel (respecting reduced motion). The child's page flip is CSS as in the mockup, paused when `prefers-reduced-motion`. **Step 4:** PASS. Commit: `feat: intro scene and homepage`.

### Task 6: Section pages

**Files:** `src/app/(site)/sections/page.tsx`, `sections/[slug]/page.tsx`. Test: `tests/e2e/sections.spec.ts`.

- [ ] **Step 1: Write the failing e2e tests.**
  - `/sections` lists all 8, each with its rule and book count.
  - `/sections/arab-history` shows the heading «التاريخ العربي», its rule, and its books.
  - `?page=999` and `?page=abc` show page 1 with status 200. *(Review Focus 5)*
  - An unknown slug returns 404.
  - Pagination links (when there is more than one page) are `<nav aria-label="الصفحات">`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. Use `generateStaticParams` for the 8 slugs; `searchParams` is read inside `<Suspense>`. **Step 4:** PASS. Commit: `feat: sections index and section pages`.

### Task 7: Book page

**Files:** `src/app/(site)/books/[slug]/page.tsx`. Test: `tests/e2e/book.spec.ts`.

- [ ] **Step 1: Write the failing e2e tests.**
  - `/books/<seeded slug>` shows the cover, the title as `h1`, the author with «ت <death AH>هـ / <death AD>م», a section link, the description, and a «المصدر والرخصة» block.
  - Buttons «اقرأ الآن» and «نزّل PDF» are present, `aria-disabled="true"`, and labelled «قريبًا» (phase 3/5).
  - «كتب مشابهة» shows up to 4 books from the same section.
  - A draft slug or unknown slug returns 404. *(Review Focus 3)*
  - The page has `<script type="application/ld+json">` with `@type: Book`, `name`, and `author`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement with `generateStaticParams` over published slugs and `generateMetadata` (title and description). **Step 4:** PASS. Commit: `feat: book page with source and related books`.

### Task 8: Search

**Files:** `src/lib/library/search.ts`, `src/app/(site)/search/page.tsx`. Tests: `tests/integration/search.test.ts`, `tests/e2e/search.spec.ts`.

**Interfaces:**
- Produces: `searchBooks(db, query: string, limit = 20): Promise<BookCardData[]>`. The query is normalised and cut to 100 characters. If it has **fewer than 2 characters after normalising, it returns `[]` without querying**. Otherwise it ranks by `greatest(similarity(normalized_text, q), word_similarity(q, normalized_text))`, with a threshold ≥ 0.2, published only.

- [ ] **Step 1: Write the failing tests.**
  - Integration (PGlite + seed): `'مقدمه ابن خلدون'` returns «مقدمة ابن خلدون» first. `'ابن بطوطه'` finds «رحلة ابن بطوطة». `'كليله'` finds «كليلة ودمنة». The typo `'كليلة ودمنه'` still finds it. `'ا'` and `'   '` return `[]`. A draft never appears. *(Review Focus 1, 2, 3)*
  - e2e: the header search for «الجاحظ» lists his books. An empty submit shows «اكتب اسم كتاب أو مؤلف». No results shows «ما لقينا شي، جرّب كلمة ثانية» with links to the sections.
- [ ] **Step 2:** FAIL. **Step 3:** Implement with a Drizzle `sql` template and bound parameters only. **Step 4:** PASS. Commit: `feat: Arabic-aware book search`.

### Task 9: «تابع كزائر»

**Files:** Modify `src/app/auth/sign-in/page.tsx` and `src/app/auth/sign-up/page.tsx`. Test: `tests/e2e/guest.spec.ts`.

- [ ] **Step 1: Write the failing e2e test.** Both pages show a link «تابع كزائر» with the line «تقدر تتصفح وتقرأ بدون حساب». Clicking it lands on `/sections`, signed out, with the header showing «سجّل دخولك».
- [ ] **Step 2:** FAIL. **Step 3:** Implement as a secondary outlined link under the card footer. **Step 4:** PASS. Commit: `feat: continue as guest from the auth pages`.

### Task 10: Accessibility gate

**Files:** `tests/e2e/a11y.spec.ts`. Install `@axe-core/playwright@4.14` (dev).

- [ ] **Step 1: Write the test.** For `/`, `/sections`, `/sections/seerah`, a book page, `/search?q=ابن`, `/auth/sign-in` and `/auth/sign-up`, at desktop and 375 px, `new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()` has **no violations with impact serious or critical**. For `/`, set `kymk:intro-seen` first.
- [ ] **Step 2:** Run. Fix whatever it finds (colour contrast, labels, landmark structure) in the owning components. **Step 3:** PASS. Commit: `test: accessibility gate on public pages`.

---

## Not in this phase
The reader, progress, the sign-up nudge after 10 pages, «كمّل من حيث وقفت», «حكاية اليوم» and streaks are phase 3. Admin editing and `revalidateTag` calls are phase 4. Real texts, PDFs, covers on R2 and licence verification are phase 5.
