# Phase 5: Books — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real, complete book texts from Arabic Wikisource in every section, plus our own volumes (مجلدات) of complete short pieces, imported as drafts with their source and licence, and a book table the owner approves before anything is published.

**Architecture:** An off-site script (`scripts/books/`) fetches Wikisource pages through the MediaWiki parse API (throttled, cached on disk), turns the HTML into clean blocks (paragraphs, verses, headings), builds chapters from a hand-written catalog, and writes each book through the existing `saveChapters` in one transaction. The catalog is the single source of truth for the real library; a book is published only when its catalog entry says `approved: true`.

**Tech Stack:** Phase 1–3 stack. One new **dev** dependency for the script: `node-html-parser` 9.0.7 (exact). Nothing new in the site bundle.

**Spec:** [docs/superpowers/specs/2026-12-01-kan-ya-ma-kan-design.md](../specs/2026-12-01-kan-ya-ma-kan-design.md) §3 (rights), §5 (sections, sources, approval), §10 (book text script).

**Owner decisions (2026-12-02):** books before the admin panel; collect as many books as possible, short or long; **volumes** (مجلدات) of short pieces in every section where it helps; sections may be uneven. **Hindawi is excluded:** its terms forbid redistributing any content (§6.3 of hindawi.org/ar/terms). Shamela copies stay excluded (spec §5).

## Global Constraints

- Text only from **ar.wikisource.org**, by authors who died before 1955. No modern editor's notes: footnotes, references and page markers are removed.
- Every imported book stores, verbatim:
  - `source_name`: `ويكي مصدر`
  - `license`: `النص في الملكية العامة، والنسخة الرقمية من ويكي مصدر برخصة المشاع الإبداعي CC BY-SA 4.0`
  - `attribution_text` (book): `نُقل النص من «<page title>» في ويكي مصدر، ونُسّق للقراءة في «كان يا ما كان».`
  - `attribution_text` (volume): `مجلد من إعداد «كان يا ما كان»، جُمعت نصوصه كما هي من ويكي مصدر: <«work», «work», …>.`
- A volume keeps each piece's original wording. Its last paragraph is the credit line `المصدر: <work>، من ويكي مصدر.`
- The first set avoids religiously controversial books (spec §3): no «رسالة الغفران», no «فصل المقال». «ألف ليلة وليلة» is offered only as a volume of selected tales suitable for a family site, never the full text.
- Status rules: a new book is a `draft`. `approved: true` publishes it. The import never unpublishes a book.
- The script runs on the developer's machine (spec §10), never on Vercel. Wikisource requests: at least 2 s apart, User-Agent `kymk-books/1.0 (free Arabic reading site)`, and every page cached in `.cache/wikisource/` (gitignored).
- One section per book. Arabic copy, no emoji.
- After an import on a live database, pages update within the `cacheLife('hours')` window. On-demand revalidation belongs to phase 6.

## Review Focus

1. **A Wikisource page that is missing, renamed, or rate-limited mid-run:** that book stops with a message naming the book and page, and nothing partial is written (no book row, no half chapters). Pinned in Tasks 4 and 5.
2. **Editor material from modern printed editions** (`[1]` markers, footnote lists, «(ص 23)» page markers, the Wikisource header and contents box): none of it reaches the reader. Pinned in Task 3.
3. **Running the sample seed again after real books are in:** a book with text keeps its pages, source and status. Pinned in Task 1.
4. **The approval gate:** a book whose entry is not approved never becomes visible, and re-importing an approved or already published book never hides it. Pinned in Task 5.
5. **A volume piece that can't be found** (the page has no such heading, or the piece is empty): the import fails for that volume with the piece's name, instead of publishing a volume with a hole. Pinned in Task 5.

---

## File Structure

```
scripts/books/clean.ts        htmlToBlocks, splitByHeadings, blocksToText, checkChapters
scripts/books/wikisource.ts   createWikisource: cached, throttled fetch of parsed pages; indexLinks
scripts/books/catalog.ts      CATALOG: the real library (data)
scripts/books/build.ts        buildChapters(source, ws)
scripts/books/import.ts       importBook(db, entry, built, now) + CLI that also writes docs/books/catalog.md
scripts/seed.ts               books only updated while they have no text; --no-sample-books
src/lib/reading/chapters.ts   saveChapters batched (two statements, not two per chapter)
tests/e2e/helpers/coming-soon-book.ts   a published book with no text, for the «قريبًا» tests
tests/unit/books-clean.test.ts, tests/unit/wikisource.test.ts
tests/integration/{seed,chapters,books-import}.test.ts
docs/books/catalog.md         generated table for the owner's approval
```

### Task 1: Keep real books safe from the sample data

**Files:** Modify `scripts/seed.ts`, `tests/e2e/global-setup.ts`, `tests/e2e/global-teardown.ts`, `tests/e2e/book.spec.ts`. Create `tests/e2e/helpers/coming-soon-book.ts`. Test: `tests/integration/seed.test.ts`.

**Interfaces:** Produces `seed(db, opts?: { sampleBooks?: boolean })` (default `true`, so CI is unchanged) and the CLI flag `--no-sample-books` (sections and authors only, for the launch database). Produces `COMING_SOON_BOOK = { slug: 'e2e-coming-soon', title: 'كتاب قادم للاختبار' }` with `createComingSoonBook(client)` / `deleteComingSoonBook(client)`, following `helpers/draft-book.ts`.

- [ ] **Step 1: Failing tests** in `seed.test.ts`:
  - `a book that already has text keeps its pages, source and status when the seed runs again`: seed, `saveChapters` on `kalila-wa-dimna`, set its `source_name` to `ويكي مصدر`, seed again. Expect `page_count > 0`, `source_name = 'ويكي مصدر'`, chapters still there.
  - `without sample books it writes the 8 sections and the authors only`: `seed(db, { sampleBooks: false })` gives 8 sections and 0 books.
- [ ] **Step 2:** Run `npx vitest run tests/integration/seed.test.ts` and see both FAIL.
- [ ] **Step 3:** In the books upsert, add `where: sql\`${books.pageCount} = 0\`` to `onConflictDoUpdate`, and only rewrite `book_search` for the rows actually written. Parse `--no-sample-books` in the CLI.
- [ ] **Step 4:** Point the two «قريبًا» tests in `book.spec.ts` («the source and licence block…» and ««اقرأ الآن» is there but disabled…») at `/books/e2e-coming-soon`, created in global setup and removed in teardown. The PDF test keeps `/books/kalila-wa-dimna`.
- [ ] **Step 5:** `npx vitest run tests/integration/seed.test.ts` PASS, and `npx playwright test tests/e2e/book.spec.ts` PASS. Commit `test: real books survive the sample seed; «قريبًا» tests use their own book`.

### Task 2: Batch `saveChapters`

Books have up to ~400 chapters, and Neon is a long round trip away. Two statements per chapter would take minutes.

**Files:** Modify `src/lib/reading/chapters.ts`. Test: `tests/integration/chapters.test.ts`.

**Interfaces:** `saveChapters(db, bookId, input)` keeps its signature and behavior. Inside its transaction it runs one multi-row insert into `chapters` (returning `id, position`) and one into `chapter_texts`, matched by `position`.

- [ ] **Step 1: Failing test** `saves 300 chapters with continuous page numbers`: 300 chapters of 260 words each. Expect `pageCount` to equal the sum of pages, chapter 1 `firstPage = 1`, chapter 300 `lastPage = pageCount`, positions 1..300, and that it took ≤ 4 queries. Count them with a drizzle `logger` on the PGlite test db.
- [ ] **Step 2:** FAIL (query count). **Step 3:** Implement. **Step 4:** the whole `chapters.test.ts` and `reader-queries.test.ts` PASS.
- [ ] **Step 5:** Commit `perf: save a book's chapters in two statements`.

### Task 3: Clean Wikisource HTML

**Files:** Create `scripts/books/clean.ts`. Test: `tests/unit/books-clean.test.ts` (inline HTML fixtures cut from real pages). Add `node-html-parser@9.0.7` to devDependencies.

**Interfaces:**
```ts
export type Block = { kind: 'heading'; level: 2 | 3 | 4; text: string } | { kind: 'para'; text: string } | { kind: 'verse'; text: string };
export function htmlToBlocks(html: string): Block[];
export function blocksToText(blocks: Block[]): string; // paragraphs and verses joined by '\n\n'; headings kept as their own paragraph
export function splitByHeadings(blocks: Block[], level: 2 | 3, introTitle: string): ChapterInput[];
export function checkChapters(chapters: ChapterInput[]): string[]; // warnings for the import report
```

- [ ] **Step 1: Failing tests**, each a named `test` with exact expectations:
  - `drops the header, contents box, edit links, styles, images and tables`: the input has `.wst-header`, `#toc`, `.mw-editsection`, `<style>`, `<img>`, `<table>` and one `<p>نص</p>`. Expect `[{ kind: 'para', text: 'نص' }]`.
  - `removes footnotes and page markers`: `<p>قال الشيخ<sup class="reference">[1]</sup> كلامًا [2] (ص 23) حسنًا</p>` plus `<ol class="references">…</ol>`. Expect `قال الشيخ كلامًا حسنًا`.
  - `joins a verse's two halves`: `<div class="abyat-sdr">قِفَا نَبْكِ</div><div class="abyat-ajz">بِسِقْطِ اللِّوَى</div>`. Expect `{ kind: 'verse', text: 'قِفَا نَبْكِ … بِسِقْطِ اللِّوَى' }`.
  - `keeps diacritics, drops zero-width characters and collapses spaces`.
  - `turns <br> inside a paragraph into separate paragraphs`.
  - `headings carry their level and lose the edit link`.
  - `splitByHeadings: each level-2 heading starts a chapter; a short intro joins the first chapter; a long intro (≥ 30 words) becomes its own chapter named introTitle; deeper headings stay in the text; chapters with no words are dropped`.
  - `checkChapters warns about a chapter under 30 words, leftover "[" or "]", and Latin letters above 2% of the text`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement with `node-html-parser`. Remove before reading text: `style, script, .ws-noexport, .noprint, .wst-header, .mw-editsection, #toc, .toc, sup.reference, .reference, ol.references, .mw-references-wrap, table, figure, img, .metadata`. Then walk `p, h2, h3, h4, .abyat-sdr + .abyat-ajz, div.poem` in document order. Remove marker patterns `/\[\d+\]/g` and `/\(ص\s*\d+\)/g`.
- [ ] **Step 4:** PASS. **Step 5:** Commit `feat: clean Wikisource pages into paragraphs, verses and headings`.

### Task 4: Fetch from Wikisource, politely

**Files:** Create `scripts/books/wikisource.ts`. Test: `tests/unit/wikisource.test.ts` (fake `fetch`, fake `sleep`, temp cache dir). Add `.cache/` to `.gitignore`.

**Interfaces:**
```ts
export type WsPage = { title: string; html: string }; // title after redirects
export function createWikisource(opts: { fetch?: typeof fetch; cacheDir: string; delayMs?: number /* 2000 */; sleep?: (ms: number) => Promise<void> }): {
  page(title: string): Promise<WsPage>;          // action=parse&prop=text&formatversion=2&redirects=1
  indexLinks(title: string): Promise<string[]>;  // linked page titles under `${resolved title}/`, in document order, no duplicates, header links excluded
};
export const pageUrl: (title: string) => string; // https://ar.wikisource.org/wiki/<title with _ , encoded>
```

- [ ] **Step 1: Failing tests:**
  - `a cached page is read from disk without a request`.
  - `waits delayMs between two network requests`.
  - `retries 429 and 5xx with growing waits, then succeeds`.
  - `gives up after 5 failures with an error naming the page`.
  - `a missing page throws «الصفحة غير موجودة في ويكي مصدر: <title>»` (the API's `missingtitle` error).
  - `follows a redirect and reports the real title`.
  - `indexLinks keeps the index's order, skips the header's previous/next links and anything outside the book`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. Cache file is `<cacheDir>/<sha1(title)>.json`. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: cached, throttled Wikisource fetch`.

### Task 5: Catalog, build and import

**Files:** Create `scripts/books/catalog.ts`, `scripts/books/build.ts`, `scripts/books/import.ts`. Test: `tests/integration/books-import.test.ts` (PGlite, seeded sections, a fake `ws` returning fixture HTML).

**Interfaces:**
```ts
// catalog.ts
export type SectionSlug = 'seerah' | 'religious-culture' | 'islamic-history' | 'arab-history' | 'epics' | 'literature' | 'travels' | 'science-thought';
export type Source =
  | { kind: 'page'; title: string; split?: 2 | 3 }    // one page, chapters at headings (none: one chapter)
  | { kind: 'index'; title: string; split?: 2 | 3 }   // the index's linked pages are the chapters (optionally split again)
  | { kind: 'volume'; pieces: { title: string; page: string; heading?: string; work: string }[] };
export type CatalogBook = {
  slug: string; title: string; section: SectionSlug; description: string; approved: boolean;
  author: { slug: string; name: string; deathYearHijri: number | null; deathYearGregorian: number | null; bio: string };
  source: Source;
};
export const CATALOG: CatalogBook[];
// build.ts
export type Built = { chapters: ChapterInput[]; sources: { title: string; url: string }[]; warnings: string[] };
export function buildChapters(source: Source, ws: Pick<ReturnType<typeof createWikisource>, 'page' | 'indexLinks'>): Promise<Built>;
// import.ts
export function importBook(db: Db, entry: CatalogBook, built: Built, now: Date): Promise<{ slug: string; pageCount: number; status: 'draft' | 'published' }>;
```
CLI: `npx tsx --env-file=.env.local scripts/books/import.ts [slug …]` imports the given books, or every book in the catalog. It prints a row per book (pages, chapters, warnings) and writes `docs/books/catalog.md`: per section, the title, author, source link, licence, pages, and «معتمد» or «ينتظر الاعتماد».

- [ ] **Step 1: Failing tests** (`books-import.test.ts`):
  - `a new book is saved as a draft with its chapters, pages, source, licence and search row`.
  - `importing the same book twice changes nothing the second time`.
  - `an approved entry is published with publishedAt; a published book stays published even if its entry is not approved`.
  - `a volume: one chapter per piece, in catalog order, each ending with «المصدر: <work>، من ويكي مصدر.», and the volume attribution lists every work once`.
  - `a volume piece whose heading is not on its page fails with «لم نجد «<heading>» في «<page>»», and nothing is written`.
  - `an index book: chapters follow the index order, titled by the last part of each page title`.
  - `an unknown section slug fails before writing`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. `importBook` does every write in one `db.transaction`: upsert the author by slug, upsert the book by slug, `saveChapters`, and upsert `book_search` with `searchTextFor`. The book's `source_url` is the `pageUrl` of the index, of the page, or of the first piece's page for a volume.
- [ ] **Step 4:** PASS. **Step 5:** Commit `feat: book catalog and Wikisource import`.

### Task 6: Fill the catalog and import the library

**Files:** Modify `scripts/books/catalog.ts`. Generated: `docs/books/catalog.md`. Every cleaning problem found here becomes a fixture test in `books-clean.test.ts` before its fix.

Candidates checked on 2026-12-02 (full text on Wikisource unless noted). Keep the titles, authors and descriptions of existing seed books with the same slug, so pages and tests stay consistent.

| Section | Books | Volumes (مجلدات) |
|---|---|---|
| السيرة النبوية | مختصر سيرة الرسول ﷺ (محمد بن عبد الوهاب) | مواقف من السيرة (from سيرة ابن هشام's available chapters) |
| الثقافة الدينية | رياض الصالحين، الأربعون النووية، صيد الخاطر | — |
| التاريخ الإسلامي | تاريخ الخلفاء (السيوطي)، الكامل في التاريخ (المجلد الأول)، فتوح الشام | — |
| التاريخ العربي | صفة جزيرة العرب (الجزء الأول) | أيام العرب (from العقد الفريد) |
| الملاحم والسير الشعبية | الزير سالم | حكايات من ألف ليلة وليلة (selected tales, family-safe) |
| الأدب والحكمة | كليلة ودمنة، البخلاء، مقامات الحريري، طوق الحمامة | المعلقات العشر |
| الرحلات والجغرافيا | رحلة ابن بطوطة، رحلة ابن جبير، رحلة ابن فضلان، أحسن التقاسيم | — |
| العلم والفكر | حي بن يقظان، عيون الأنباء في طبقات الأطباء، المنقذ من الضلال، الفهرست | — |

- [ ] **Step 1:** For each candidate, read its index or page HTML (cached) and choose `kind` and `split`. Drop a candidate that turns out incomplete or unsuitable, and note why in `catalog.md`.
- [ ] **Step 2:** Import everything into the development database. Every book: no errors, no warnings left unexplained.
- [ ] **Step 3:** Read the first, a middle and the last chapter of every book in the reader at 1280 and 375. Check that no header, footnote or marker leaks through, that verses read well, and that chapter titles make sense.
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm test && npm run test:e2e` green. Commit `feat: the launch library from Wikisource (drafts)`.

### Task 7: The owner's approval

- [ ] **Step 1:** Show the owner `docs/books/catalog.md` (section, title, author, source link, licence, pages). For a local preview, mark the books `approved: true` on the development database only after he says so.
- [ ] **Step 2:** On his approval, set `approved: true` for the approved entries, re-run the import (cached), check a few book pages, and update `docs/PROGRESS.md`. Commit `feat: publish the approved books`.
