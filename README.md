<div align="center">

# كان يا ما كان

**مكتبة عربية مجانية للسيرة والتاريخ والملاحم، تقرأ كتبها داخل الموقع مباشرة.**

A free Arabic digital library of biography, history and epics, built for reading in the browser.

**[www.readkanyamakan.com](https://www.readkanyamakan.com)**

[![CI](https://github.com/TARQ318/kan-ya-ma-kan/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/TARQ318/kan-ya-ma-kan/actions/workflows/ci.yml)

<img src="docs/images/home.png" alt="الصفحة الرئيسية: البحث والأقسام الثمانية وأحدث الكتب" width="820">

</div>

## بالعربي

- **22 كتابًا** في 8 أقسام، حوالي 5,000 صفحة، من نصوص الملكية العامة في ويكي مصدر.
- **تقرأ بدون حساب**، ومكانك محفوظ في متصفحك. ولو سجّلت، ينتقل تقدمك لحسابك وتكمّل من أي جهاز.
- **سلسلة قراءة، وهدف يومي، وتحدٍّ سنوي، ورفوف** لكتبك.
- **بحث يفهم العربي:** «مقدمه» تلقى «مقدمة»، و«احمد» تلقى «أحمد»، حتى مع خطأ إملائي بسيط.
- **قارئ مريح:** فصول، وحجم خط، ووضع ليلي، ومصمم للجوال.

| صفحة الكتاب | القارئ |
|---|---|
| ![صفحة كتاب كليلة ودمنة، وفيها المصدر والرخصة](docs/images/book.png) | ![القارئ مفتوح على كتاب حي بن يقظان](docs/images/reader.png) |

## What it does

- **Reading without an account.** Progress lives in the browser and moves into the account on sign-up, without leaking to the next person who signs in on a shared device.
- **Reasons to come back.** Resume on any device, a reading streak, a daily goal, a yearly challenge and shelves. A page counts after 15 seconds on screen, so flipping through does not.
- **Arabic-aware search.** Text and query go through the same normalisation (diacritics, alef forms, ة/ه, ى/ي, digits), then PostgreSQL `pg_trgm` handles typos and partial words.
- **Accounts.** Email and password with verification and reset, or Google. Readers can delete their account and its data.
- **Admin panel.** Reading numbers, recent members with masked emails, and book editing that refreshes the cached pages.

## How it is built

| Area | Choice |
|---|---|
| App | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| Data | PostgreSQL on Neon, Drizzle ORM, SQL migrations |
| Accounts | Better Auth, with sessions and rate limits in the database |
| Interface | Tailwind CSS 4, right-to-left throughout, Amiri typeface |
| Email | Resend |
| Hosting | Vercel |
| Tests | Vitest, PGlite, Playwright, axe |

### Engineering notes

- **Public pages are cached, personal ones are not.** Library and reading pages are served from cache and refreshed by tag when a book changes. Per-reader data loads separately.
- **Books come through an import pipeline** in [`scripts/books`](scripts/books). It fetches each text from Wikisource, cleans the markup, splits it into chapters and fixed pages of about 250 words, and records the source and licence. A correction that does not match its text exactly once stops the import.
- **Quotations are checked.** Quranic verses in the books are compared with the [Tanzil](https://tanzil.net) text ([report](docs/books/quran-check.md)), and the Forty Hadith were compared one by one with a reference edition ([report](docs/books/hadith-check.md)).
- **Security.** Content Security Policy and HSTS, same-origin checks on writes, limits on sign-in attempts and outgoing email, bot checks on the auth forms, and a partial AI-assisted source [audit](docs/security/2026-12-03-audit-run-1.md). Six of its seven leads were fixed with regression tests, and the seventh was ruled out on the deployed site.
- **Accessibility.** Automated axe checks, keyboard focus, and support for reduced motion.

### Tests

About 375 unit and integration tests run against an in-process PostgreSQL (PGlite). The Playwright suite adds about 290 runs across desktop and mobile sizes, against a production build. CI runs all of it on every pull request.

## Run it locally

You need Node.js 22 or later and a PostgreSQL database. A free Neon project works.

```bash
git clone https://github.com/TARQ318/kan-ya-ma-kan.git
cd kan-ya-ma-kan
npm ci
cp .env.example .env.local   # then fill in the values
npm run db:migrate
npx tsx --env-file=.env.local scripts/seed.ts
npm run dev
```

The seed adds the sections and sample books without text. To import a real one:

```bash
npx tsx --env-file=.env.local scripts/books/import.ts kalila-wa-dimna
```

Run the checks:

```bash
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
```

## Project layout

| Path | Contents |
|---|---|
| `src/app` | Pages and API routes |
| `src/components` | Interface components |
| `src/lib` | Reading, library, search, auth and email logic |
| `scripts/books` | Book catalogue and import pipeline |
| `drizzle` | Database migrations |
| `tests` | Unit, integration and browser tests |
| `docs` | Design document, plans, reports and progress log (in Arabic) |

## Sources and licence

The books are in the public domain. Their digital texts come from [Arabic Wikisource](https://ar.wikisource.org) under CC BY-SA 4.0, and every book page shows its source and licence. The full list is in the [catalogue](docs/books/catalog.md).

The code is public to read. It has no open-source licence, so all rights are reserved.
