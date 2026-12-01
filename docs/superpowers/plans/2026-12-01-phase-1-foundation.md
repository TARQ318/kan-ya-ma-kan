# Phase 1: Foundation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A running Next.js app for «كان يا ما كان» with the full library database schema, working accounts (email + Google, verification, password reset, rate limits, 30-day sessions), security headers, route protection and CI. There are no library pages yet.

**Architecture:** A single Next.js 16 App Router app in TypeScript. Postgres is reached through Drizzle with the `pg` driver, so the same driver works against Neon in production and plain Postgres in CI. Integration tests run on in-process PGlite. Better Auth owns users, sessions and rate limits through the Drizzle adapter, and email goes through a small `EmailSender` interface. In production it uses Resend; in tests it records messages.

**Tech Stack:** Next.js 16.4, React 19.3, TypeScript (strict), Tailwind CSS 4.3, Drizzle ORM 0.45 + drizzle-kit 0.31, pg 8, PGlite 0.6 (tests only), Better Auth 1.7, Resend 6, Zod 4, botid 1.5, Vitest 5, Playwright 1.65.

**Spec:** [docs/superpowers/specs/2026-12-01-kan-ya-ma-kan-design.md](../specs/2026-12-01-kan-ya-ma-kan-design.md), sections 6, 9, 10, 11, 12, 13, 14 (phase 1), 15.

## Global Constraints

- Node `>=22` in `package.json` `engines` (Vercel default is Node 26 LTS; local is 24).
- Package manager: npm. TypeScript `strict: true`.
- `<html lang="ar" dir="rtl">` on every page. Font: **Amiri** (weights 400, 700) through `next/font/google`, and nothing else.
- Colour tokens (Tailwind v4 `@theme`): `--color-sand: #E9D8B6`, `--color-sand-light: #F4E9D2`, `--color-clay: #C4955F`, `--color-ochre: #96552E`, `--color-earth: #3B2A1C`, `--color-earth-soft: #5C4128`.
- No emoji as icons; use inline SVG.
- All user-facing copy is Arabic. The plan gives exact strings where it fixes them.
- Secrets live only in env vars. `.env*` stays git-ignored, and `.env.example` lists every key with no values.
- Session: `expiresIn` 30 days, `updateAge` 1 day. Multiple devices are allowed.
- Rate limits (Better Auth `rateLimit`, `storage: "database"`, always enabled): sign-in **5 / 60 s**, sign-up **3 / 60 s**, forgot-password **3 / 600 s**, everything else **60 / 60 s**, per IP.
- Timezone for anything date-based: `Asia/Riyadh`.
- Every task ends green on `npm run lint && npm run typecheck && npm test`.

## Review Focus

1. **Email case and spaces.** Signing up as ` Ali@Mail.com ` and later as `ali@mail.com` must be treated as the same address, so the second sign-up is refused. Pinned in Task 4.
2. **Expired or already-used links.** Opening a verification or reset link twice shows an Arabic error with a way to request a new link, never a crash or a blank page. Pinned in Task 6.
3. **A Google user tries email sign-up with the same address.** They get a clear Arabic message ("هذا الإيميل مسجّل، سجّل دخولك بـ Google"), and no second user is created. Pinned in Task 4.
4. **Rate limit hit.** The user sees an Arabic message telling them to wait and try again (`429` mapped to copy), not a generic error. Pinned in Task 6.
5. **Missing env in production.** The app fails at start with a message naming the missing key, rather than failing later on the first sign-in. Pinned in Task 2.

---

## File Structure

```
package.json, tsconfig.json, next.config.ts, drizzle.config.ts, vitest.config.ts, playwright.config.ts
.env.example
src/
  app/
    layout.tsx                 RTL shell, Amiri font, theme
    globals.css                Tailwind + @theme tokens
    page.tsx                   placeholder home ("كان يا ما كان", until phase 2)
    api/auth/[...all]/route.ts Better Auth handler (+ BotID on sign-up/sign-in)
    auth/sign-in/page.tsx, auth/sign-up/page.tsx, auth/check-email/page.tsx,
    auth/forgot/page.tsx, auth/reset/page.tsx, auth/link-error/page.tsx
    my/page.tsx                protected placeholder
    admin/page.tsx             admin-only placeholder
  proxy.ts                     cookie gate for /my and /admin (Next 16 "proxy", formerly middleware)
  lib/
    env.ts                     Zod-validated env
    db/client.ts               pg Pool + drizzle instance
    db/schema/auth.ts          Better Auth tables (generated, then committed)
    db/schema/library.ts       library tables
    db/schema/index.ts         re-exports
    auth/server.ts             createAuth(db, email) + default `auth`
    auth/client.ts             browser auth client
    auth/session.ts            getSession(), requireUser(), requireAdmin()
    auth/messages.ts           error code → Arabic copy
    email/sender.ts            EmailSender interface, Resend + memory implementations
    email/templates.ts         verification + reset emails (Arabic)
  components/auth/             AuthCard, GoogleButton, form fields
drizzle/                       generated SQL migrations
scripts/make-admin.ts          promote a user to admin by email
tests/
  helpers/test-db.ts           PGlite + migrations per test file
  unit/…, integration/…, e2e/…
.github/workflows/ci.yml
```

---

### Task 1: Project scaffold, RTL shell and test tooling

**Files:**
- Create: everything under the scaffold, plus `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `vitest.config.ts`, `playwright.config.ts`, `tests/unit/smoke.test.ts`, `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test` (vitest run), `test:e2e` (playwright test), `db:generate`, `db:migrate`. Path alias `@/*` maps to `src/*`.

- [ ] **Step 1:** Scaffold into the existing repo root:
  `npx create-next-app@16.4 . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes`. The root holds only `README.md`, `.gitignore` and `docs/`; merge `.gitignore` and don't overwrite `docs/`.
- [ ] **Step 2:** Install the dev tools: `npm i -D vitest@5 @vitejs/plugin-react vite-tsconfig-paths @playwright/test@1.65` and `npx playwright install chromium`. Add `"engines": {"node": ">=22"}` and the scripts above.
- [ ] **Step 3: Write the failing e2e test** `tests/e2e/shell.spec.ts`:
  ```ts
  test('shell is Arabic RTL with Amiri', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('كان يا ما كان');
    const font = await page.locator('h1').evaluate(el => getComputedStyle(el).fontFamily);
    expect(font).toMatch(/Amiri/i);
  });
  ```
  `playwright.config.ts`: `webServer: { command: 'npm run build && npm run start', port: 3000, reuseExistingServer: !process.env.CI }`, Chromium only, plus one project with mobile viewport 375×812.
- [ ] **Step 4:** Run `npm run test:e2e`. Expected: FAIL (the default page is English with no `dir`).
- [ ] **Step 5:** Implement `layout.tsx`: `lang="ar" dir="rtl"`, Amiri through `next/font/google` (`subsets: ['arabic']`, `weight: ['400','700']`, `variable: '--font-amiri'`), and `metadata.title = 'كان يا ما كان'`. In `globals.css`, put the `@theme` colour tokens from Global Constraints, `--font-sans: var(--font-amiri)`, and body `bg-sand text-earth`. `page.tsx` is a centred `<h1>كان يا ما كان</h1>` and a line `قريبًا…`.
- [ ] **Step 6:** Add `tests/unit/smoke.test.ts` (`expect(1+1).toBe(2)`) so `npm test` has a target. Configure `vitest.config.ts` with `tsconfigPaths()`, `environment: 'node'`, `include: ['tests/unit/**/*.test.ts','tests/integration/**/*.test.ts']`.
- [ ] **Step 7:** Run `npm run lint && npm run typecheck && npm test && npm run test:e2e`. Expected: all PASS.
- [ ] **Step 8:** Commit: `chore: scaffold Next.js app with Arabic RTL shell and test tooling`.

### Task 2: Validated environment

**Files:**
- Create: `src/lib/env.ts`, `.env.example`, `tests/unit/env.test.ts`

**Interfaces:**
- Produces: `parseEnv(source: Record<string, string | undefined>): Env` and `export const env: Env` (parsed from `process.env` on first import).
  `Env = { DATABASE_URL: string; BETTER_AUTH_SECRET: string; BETTER_AUTH_URL: string; GOOGLE_CLIENT_ID: string; GOOGLE_CLIENT_SECRET: string; RESEND_API_KEY?: string; EMAIL_FROM: string; EMAIL_TRANSPORT: 'resend' | 'memory'; NODE_ENV: 'development' | 'test' | 'production' }`

- [ ] **Step 1: Write the failing tests:**
  - `parseEnv` with all keys returns them, and `EMAIL_TRANSPORT` defaults to `'resend'`.
  - Missing `DATABASE_URL` throws an error whose message contains `DATABASE_URL`. *(Review Focus 5)*
  - `BETTER_AUTH_SECRET` shorter than 32 chars throws.
  - `EMAIL_TRANSPORT='resend'` without `RESEND_API_KEY` throws, with a message containing `RESEND_API_KEY`.
  - `NODE_ENV='production'` with `EMAIL_TRANSPORT='memory'` throws.
- [ ] **Step 2:** Run `npx vitest run tests/unit/env.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement with a Zod object plus `superRefine` for the two cross-field rules. Join issues into one message: `Invalid environment: <KEY>: <reason>; …`.
- [ ] **Step 4:** Write `.env.example` with every key and no values. Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: validate environment with zod`.

### Task 3: Database schema, migrations and test database

**Files:**
- Create: `drizzle.config.ts`, `src/lib/db/client.ts`, `src/lib/db/schema/library.ts`, `src/lib/db/schema/index.ts`, `drizzle/*` (generated), `tests/helpers/test-db.ts`, `tests/integration/schema.test.ts`

**Interfaces:**
- Produces:
  - `db` (from `client.ts`): `NodePgDatabase<typeof schema>` over a `pg.Pool` (`max: 10`, `idleTimeoutMillis: 10_000`) using `env.DATABASE_URL`.
  - `type Db = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>`. Every server function that touches the DB takes `db: Db` (or defaults to `db`), so tests inject PGlite.
  - `createTestDb(): Promise<{ db: PgliteDatabase<typeof schema>; close(): Promise<void> }>`: a fresh PGlite with the `pg_trgm` extension, and every migration in `drizzle/` applied.
  - Tables and columns are exactly as the spec's section 10 lists them, with these names: `sections`, `authors`, `books`, `chapters`, `book_search`, `reading_progress`, `shelf_items`, `daily_activity`, `user_goals`, `paths`, `path_items`, `stories`. Enums: `book_status` (`draft`,`published`,`hidden`) and `shelf` (`reading`,`finished`,`want`,`favorite`). FKs to `user.id` use `onDelete: 'cascade'`.

- [ ] **Step 1:** `npm i drizzle-orm@0.45 pg@8` and `npm i -D drizzle-kit@0.31 @types/pg @electric-sql/pglite@0.6`. In `drizzle.config.ts`: dialect `postgresql`, schema `./src/lib/db/schema/index.ts`, out `./drizzle`.
- [ ] **Step 2: Write the failing tests** in `tests/integration/schema.test.ts`, using `createTestDb()`:
  - Inserting two `books` with the same `slug` fails.
  - `reading_progress` is unique on `(user_id, book_id)`.
  - `shelf_items` is unique on `(user_id, book_id, shelf)`; the same book on two different shelves is allowed.
  - `daily_activity` is unique on `(user_id, day)`, and `day` is a `date` column.
  - Deleting a user cascades to their `reading_progress`, `shelf_items` and `daily_activity`.
  - `select similarity('كان','كان يا ما كان')` returns a number > 0 (proves `pg_trgm` is enabled by the migration).
  - A GIN trigram index exists on `book_search.normalized_text` (query `pg_indexes`).
- [ ] **Step 3:** Run `npx vitest run tests/integration/schema.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Write `library.ts`. The `user` table it references comes from Task 4; until then add a minimal `user` table in `schema/auth.ts` (`id text pk`) that Task 4 replaces with the generated one. Run `npm run db:generate`, then prepend `CREATE EXTENSION IF NOT EXISTS pg_trgm;` to the first migration SQL file. Implement `createTestDb` using `drizzle-orm/pglite/migrator`, with `pg_trgm` from `@electric-sql/pglite/contrib/pg_trgm`.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Commit: `feat: add library database schema and migrations`.

### Task 4: Better Auth server: email, Google, verification, sessions, rate limits, roles

**Files:**
- Create: `src/lib/email/sender.ts`, `src/lib/email/templates.ts`, `src/lib/auth/server.ts`, `src/lib/auth/session.ts`, `src/lib/auth/messages.ts`, `src/app/api/auth/[...all]/route.ts`, `scripts/make-admin.ts`, `tests/integration/auth.test.ts`
- Modify: `src/lib/db/schema/auth.ts` (replace with the generated Better Auth schema), plus a new migration

**Interfaces:**
- Consumes: `Db`, `createTestDb`, `env`.
- Produces:
  - `interface EmailSender { send(msg: { to: string; subject: string; html: string; text: string }): Promise<void> }`, plus `createResendSender(apiKey, from)` and `createMemorySender(): EmailSender & { sent: Msg[] }`.
  - `createAuth(deps: { db: Db; email: EmailSender; baseURL: string; secret: string; google?: { clientId: string; clientSecret: string } })`. This returns the Better Auth instance. `export const auth = createAuth({...from env})`.
  - `user.role`: additional field `'user' | 'admin'`, default `'user'`, `input: false` (it cannot be set from sign-up).
  - `getSession(): Promise<{ user: { id; name; email; role } } | null>` (reads `headers()`), `requireUser()` (redirects to `/auth/sign-in?next=<path>`), and `requireAdmin()` (`notFound()` for non-admins, so the page's existence isn't revealed).
  - `authErrorMessage(code: string, hint?: { provider?: 'google' }): string`: Arabic copy for `USER_ALREADY_EXISTS`, `INVALID_EMAIL_OR_PASSWORD`, `EMAIL_NOT_VERIFIED`, `TOO_MANY_REQUESTS`, `INVALID_TOKEN`, `PASSWORD_TOO_SHORT`, plus a default.

- [ ] **Step 1:** `npm i better-auth@1.7 resend@6 zod@4`. Write `createAuth` with these settings: `database: drizzleAdapter(db, { provider: 'pg' })`, `emailAndPassword: { enabled: true, requireEmailVerification: true, minPasswordLength: 8, sendResetPassword, revokeSessionsOnPasswordReset: true }`, `emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true, expiresIn: 3600, sendVerificationEmail }`, `socialProviders.google` (only when configured), `account.accountLinking: { enabled: true, trustedProviders: ['google'] }`, `session: { expiresIn: 60*60*24*30, updateAge: 60*60*24 }`, `rateLimit` per Global Constraints, `user.additionalFields.role`. Then generate the auth schema with `npx @better-auth/cli generate --output src/lib/db/schema/auth.ts` (it must include the `rateLimit` table). Nothing is deployed yet, so **delete the migrations from Task 3 and regenerate from scratch** with `npm run db:generate`, then re-add the `CREATE EXTENSION IF NOT EXISTS pg_trgm;` line to the first file. Task 3's schema tests must still pass.
- [ ] **Step 2: Write the failing tests** in `tests/integration/auth.test.ts`. Each test calls `createAuth({ db: testDb, email: memorySender, … })` and the server API (`auth.api.*`) or `auth.handler(new Request(…))`:
  - Sign-up creates a user with `emailVerified=false`, `role='user'`, and exactly one email to that address whose `html` contains a verification URL.
  - Sign-in before verification fails with code `EMAIL_NOT_VERIFIED`.
  - Following the verification URL, then signing in, succeeds and returns a session whose `expiresAt` is about 30 days from now (± 1 minute).
  - Sign-up with `role: 'admin'` in the body still produces `role='user'`.
  - *(Review Focus 1)* Sign-up as `' Ali@Mail.com '` and then as `'ali@mail.com'`: the second fails with `USER_ALREADY_EXISTS`. The stored email is `ali@mail.com`.
  - *(Review Focus 3)* Insert a user plus a Google `account` row for `g@mail.com`. Email sign-up with `g@mail.com` fails with `USER_ALREADY_EXISTS`, and the user count is unchanged. `authErrorMessage` for that case (`USER_ALREADY_EXISTS` with an existing Google account) returns `هذا الإيميل مسجّل، سجّل دخولك بـ Google`. Add a `providerHint` param: `authErrorMessage(code, { provider?: 'google' })`.
  - The 6th sign-in request within 60 s from the same `x-forwarded-for` returns `429`.
  - Signing in on two "devices" (two sign-ins) leaves both sessions valid. After a password reset, both are revoked.
  - A reset email link token used twice: the second attempt fails with `INVALID_TOKEN`.
- [ ] **Step 3:** Run `npx vitest run tests/integration/auth.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Implement the senders and templates. The templates use Arabic subject lines `أكّد إيميلك في «كان يا ما كان»` and `استعادة كلمة المرور`, an RTL `html` with an inline-styled button, and a plain-text fallback. Implement `session.ts` and `messages.ts`. Implement `route.ts` with `toNextJsHandler(auth)`: `export const { GET, POST } = …`. Normalise emails (trim + lowercase) in a `databaseHooks.user.create.before` hook *and* in the sign-in body. Use a `hooks.before` middleware on `/sign-in/email` and `/sign-up/email`, so that lookups match.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Write `scripts/make-admin.ts <email>` (run with `npx tsx`). It sets `role='admin'` and prints `تمت الترقية: <email>`, or exits with code 1 and `لا يوجد مستخدم بهذا الإيميل`. Add one integration test that calls its exported `makeAdmin(db, email)` function.
- [ ] **Step 7:** Commit: `feat: accounts with email verification, Google, rate limits and roles`.

### Task 5: Route protection and security headers

**Files:**
- Create: `src/proxy.ts`, `src/app/my/page.tsx`, `src/app/admin/page.tsx`, `tests/e2e/security.spec.ts`
- Modify: `next.config.ts`

**Interfaces:**
- Consumes: `requireUser`, `requireAdmin`.
- Produces: `proxy.ts`. It sends requests to `/my/*` and `/admin/*` that carry no Better Auth session cookie (`getSessionCookie` from `better-auth/cookies`) to `/auth/sign-in?next=<path>`. This is the fast path only; the real check is `requireUser`/`requireAdmin` inside each page.

- [ ] **Step 1: Write the failing e2e tests:**
  - `GET /` response headers include `content-security-policy` (containing `default-src 'self'` and `frame-ancestors 'none'`), `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, and `permissions-policy`.
  - An anonymous visit to `/my` ends at `/auth/sign-in?next=%2Fmy`.
  - An anonymous visit to `/admin` ends at `/auth/sign-in?next=%2Fadmin`.
  - (After Task 6 provides sign-in) a signed-in normal user visiting `/admin` gets a 404. Add this test in Task 6.
- [ ] **Step 2:** Run `npm run test:e2e -- security`. Expected: FAIL.
- [ ] **Step 3:** Implement the headers in `next.config.ts` `headers()` for `/:path*`. The CSP allows `self`, `https://fonts.gstatic.com` (fonts), `https://accounts.google.com` (form-action/connect), and `https://*.r2.dev`/your R2 public host (img, connect). In development only, add `'unsafe-eval'` to `script-src`. Next's inline runtime script needs a nonce: set up the CSP with a per-request nonce in `proxy.ts`, following `node_modules/next/dist/docs` "Content Security Policy" guide for 16.4, rather than `'unsafe-inline'`. Implement `proxy.ts`, plus `/my` (`requireUser`, shows `أهلًا <name>`) and `/admin` (`requireAdmin`, shows `لوحة الأدمن`).
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: protect /my and /admin and add security headers`.

### Task 6: Account pages (Arabic UI) and BotID

**Files:**
- Create: `src/lib/auth/client.ts`, `src/components/auth/*`, the six pages under `src/app/auth/`, `tests/e2e/auth.spec.ts`, `tests/e2e/helpers/mailbox.ts`
- Modify: `src/app/api/auth/[...all]/route.ts` (BotID), `src/lib/email/sender.ts` (`createFileSender` for e2e), `src/lib/env.ts` (`EMAIL_TRANSPORT` adds `'file'`, which is not allowed in production)

**Interfaces:**
- Consumes: `auth`, `authErrorMessage`, `EmailSender`.
- Produces: `authClient = createAuthClient()` from `better-auth/react`. `createFileSender(path)` appends JSON lines to `.e2e/emails.jsonl`. `readLastEmail(to): Promise<{ subject; html; link }>` is the Playwright helper.

- [ ] **Step 1: Write the failing e2e tests** (the app runs with `EMAIL_TRANSPORT=file` against the CI/local test Postgres):
  - **Sign-up flow:** fill الاسم / الإيميل / كلمة المرور, then press `أنشئ حسابك`. It lands on `/auth/check-email`, which shows `أرسلنا لك رابط التأكيد على <email>`. Open the link from the mailbox, and it ends signed in on `/my` showing `أهلًا <name>`.
  - **Sign-in errors:** a wrong password shows `الإيميل أو كلمة المرور غير صحيحة`. An unverified account shows `أكّد إيميلك أولًا` and a button `أرسل رابط التأكيد مرة ثانية`.
  - *(Review Focus 4)* Six quick sign-ins: the 6th shows `محاولات كثيرة، جرّب بعد دقيقة`.
  - **Forgot / reset:** `/auth/forgot`, then the email, then `/auth/reset?token=…`. Set a new password, and it ends signed in. Signing in with the old password fails.
  - *(Review Focus 2)* Opening the same verification link twice: the second shows `/auth/link-error` with `انتهت صلاحية الرابط أو استُخدم من قبل` and a button `اطلب رابطًا جديدًا`. Do the same for a reset link.
  - **Google:** `/auth/sign-in` and `/auth/sign-up` show the button `المتابعة بحساب Google`, and clicking it calls `signIn.social({ provider: 'google' })`. Assert that the request goes to `/api/auth/sign-in/social`; don't follow it to Google.
  - Signed-in normal user visiting `/admin` gets a 404 (from Task 5).
  - **Keyboard:** every auth form can be completed with Tab and Enter only, and the focused input has a visible outline.
- [ ] **Step 2:** Run `npm run test:e2e -- auth`. Expected: FAIL.
- [ ] **Step 3:** Implement the pages with client forms validated by Zod. Use the same rules as the server: an 8-character minimum password, an email, and a name of 2–60 characters. Field errors in Arabic sit under each field. Server errors are mapped with `authErrorMessage`. `next` is honoured after sign-in, but only for same-site paths that start with `/`. The `AuthCard` layout uses sand/earth tokens, the ochre primary button, and the Amiri font. The pages work at 375 px.
- [ ] **Step 4:** BotID: `npm i botid@1.5`. Wrap the `next.config.ts` export with `withBotId`, and add `initBotId({ protect: [{ path: '/api/auth/sign-up/email', method: 'POST' }, { path: '/api/auth/sign-in/email', method: 'POST' }] })` in `src/instrumentation-client.ts`. In `route.ts` `POST`, call `checkBotId()` for those two paths. If `isBot` is true, return `403` with `{ code: 'BOT_DETECTED' }`. Add `BOT_DETECTED` to `authErrorMessage`: `تعذّر التحقق، حدّث الصفحة وجرّب مرة ثانية`. (BotID reports "not a bot" outside Vercel, so e2e is unaffected.)
- [ ] **Step 5:** Run `npm run test:e2e`. Expected: all PASS.
- [ ] **Step 6:** Commit: `feat: Arabic account pages with Google sign-in and bot protection`.

### Task 7: Continuous integration

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: all npm scripts.

- [ ] **Step 1:** The workflow runs on `pull_request` and on `push` to `main`. It uses `ubuntu-latest` with Node 24, and a `postgres:17` service (`POSTGRES_PASSWORD=postgres`, health check). The env uses a test `DATABASE_URL`, a random 32-plus-character `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=http://localhost:3000`, dummy Google keys, `EMAIL_TRANSPORT=file`, and `EMAIL_FROM=test@example.com`. The steps are: `npm ci`, then `npm audit --audit-level=high`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run db:migrate`, `npx playwright install --with-deps chromium`, and `npm run test:e2e`. On failure, upload the Playwright report as an artifact.
- [ ] **Step 2:** Push the branch, open a PR, and confirm the workflow is green. Expected: every job passes.
- [ ] **Step 3:** Commit: `ci: lint, typecheck, unit, integration and e2e on every PR`.

---

## Before you start (needs the owner)

Local development and the e2e tests need a Postgres. The owner creates a free **Neon** project and puts its **pooled** connection string (the host contains `-pooler`) in `.env.local` (`DATABASE_URL`), plus a second Neon branch for tests if they prefer. Tasks 1–4 run without it, because integration tests use PGlite. **Google** keys are needed only for manually trying the real Google button; the tests don't need them. **Resend** is needed only when real emails should be sent.

## Not in this phase

The intro scene and the home page, sections, book pages, search and Arabic normalisation all come in phase 2. The reader, progress, streaks, the sign-up nudge and moving visitor progress onto the account come in phase 3. Admin features come in phase 4, books in phase 5, and the k6/Lighthouse/axe suites and deploy in phase 6.
