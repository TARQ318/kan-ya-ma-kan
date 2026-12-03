import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import { getAccountInfo, joinDate } from '@/lib/auth/account';
import { createAuth } from '@/lib/auth/server';
import { createMemorySender, type MemorySender } from '@/lib/email/sender';
import { makeAdmin } from '../../scripts/make-admin';
import * as s from '@/lib/db/schema';

const BASE = 'http://localhost:3000';
let t: TestDb;
let mail: MemorySender;
let auth: ReturnType<typeof createAuth>;

beforeEach(async () => {
  t = await createTestDb();
  mail = createMemorySender();
  auth = createAuth({ db: t.db, email: mail, baseURL: BASE, secret: 'test-secret-'.padEnd(40, 'x') });
});
afterEach(async () => {
  await t.close();
});

function call(path: string, body?: unknown, opts: { ip?: string; cookie?: string; method?: string } = {}) {
  const headers: Record<string, string> = { origin: BASE, 'x-forwarded-for': opts.ip ?? '10.0.0.1' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (opts.cookie) headers.cookie = opts.cookie;
  return auth.handler(
    new Request(path.startsWith('http') ? path : `${BASE}/api/auth${path}`, {
      method: opts.method ?? (body === undefined ? 'GET' : 'POST'),
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

const cookieOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');

const linkIn = (html: string) => {
  const m = html.match(/href="([^"]+)"/);
  if (!m) throw new Error('no link in email');
  return m[1].replace(/&amp;/g, '&');
};

/** Reset links look like /api/auth/reset-password/<token>?callbackURL=… */
const resetTokenIn = (html: string) => {
  const m = new URL(linkIn(html)).pathname.match(/\/reset-password\/([^/]+)$/);
  if (!m) throw new Error('no reset token in link');
  return m[1];
};

async function signUp(email = 'ali@example.com', password = 'kalimat-sirr-1') {
  return call('/sign-up/email', { name: 'علي', email, password });
}

async function signUpAndVerify(email = 'ali@example.com', password = 'kalimat-sirr-1') {
  await signUp(email, password);
  const verifyRes = await call(linkIn(mail.sent.at(-1)!.html));
  expect(verifyRes.status).toBeLessThan(400);
}

async function codeOf(res: Response) {
  return ((await res.clone().json()) as { code?: string }).code;
}

describe('sign-up and verification', () => {
  test('sign-up creates an unverified user with role "user" and sends one verification email', async () => {
    const res = await signUp();
    expect(res.status).toBe(200);
    const [u] = await t.db.select().from(s.user);
    expect(u).toMatchObject({ email: 'ali@example.com', emailVerified: false, role: 'user' });
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].to).toBe('ali@example.com');
    expect(mail.sent[0].subject).toBe('أكّد إيميلك في «كان يا ما كان»');
    expect(linkIn(mail.sent[0].html)).toContain('/api/auth/verify-email?token=');
  });

  test('sign-in before verification fails with EMAIL_NOT_VERIFIED', async () => {
    await signUp();
    const res = await call('/sign-in/email', { email: 'ali@example.com', password: 'kalimat-sirr-1' });
    expect(res.status).toBe(403);
    expect(await codeOf(res)).toBe('EMAIL_NOT_VERIFIED');
  });

  test('after verifying, sign-in returns a session that lasts 30 days', async () => {
    await signUpAndVerify();
    const res = await call('/sign-in/email', { email: 'ali@example.com', password: 'kalimat-sirr-1' });
    expect(res.status).toBe(200);
    const session = await auth.api.getSession({ headers: new Headers({ cookie: cookieOf(res) }) });
    const days = (new Date(session!.session.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.99);
    expect(days).toBeLessThan(30.01);
  });

  test('a sign-up body cannot make the user an admin', async () => {
    await call('/sign-up/email', { name: 'علي', email: 'ali@example.com', password: 'kalimat-sirr-1', role: 'admin' });
    const admins = await t.db.select().from(s.user).where(eq(s.user.role, 'admin'));
    expect(admins).toHaveLength(0);
  });

  test('emails are trimmed and lower-cased, so the same address cannot sign up twice', async () => {
    await signUpAndVerify(' Ali@Example.com ');
    // A repeat sign-up for a verified account gets the same generic reply (no account enumeration);
    // the owner is told by email instead.
    expect((await signUp('ali@example.com')).status).toBe(200);
    const users = await t.db.select().from(s.user);
    expect(users).toHaveLength(1);
    expect(users[0].email).toBe('ali@example.com');
    const notice = mail.sent.at(-1)!;
    expect(notice.to).toBe('ali@example.com');
    expect(notice.subject).toBe('عندك حساب في «كان يا ما كان»');
    expect(notice.html).toContain('/auth/sign-in');
  });

  test('a repeat sign-up for a Google account tells the owner to sign in with Google', async () => {
    const now = new Date();
    await t.db.insert(s.user).values({ id: 'g1', name: 'غادة', email: 'g@example.com', emailVerified: true, createdAt: now, updatedAt: now });
    await t.db.insert(s.account).values({ id: 'a1', accountId: 'google-123', providerId: 'google', userId: 'g1', createdAt: now, updatedAt: now });
    expect((await signUp('G@example.com')).status).toBe(200);
    expect(await t.db.select().from(s.user)).toHaveLength(1);
    const notice = mail.sent.at(-1)!;
    expect(notice.to).toBe('g@example.com');
    expect(notice.html).toContain('سجّل دخولك بحساب Google');
  });
});

describe('server-side input rules', () => {
  test('sign-up straight to the API is held to the same name rules as the form', async () => {
    for (const name of ['x'.repeat(61), 'زوروا https://evil.example']) {
      const res = await call('/sign-up/email', { name, email: 'ali@example.com', password: 'kalimat-sirr-1' });
      expect(res.status).toBe(400);
      expect(await codeOf(res)).toBe('INVALID_NAME');
    }
    expect(await t.db.select().from(s.user)).toHaveLength(0);
    expect(mail.sent).toHaveLength(0);
  });

  test('OAuth errors are sent to the Arabic sign-in page, not the built-in English one', () => {
    expect(auth.options.onAPIError?.errorURL).toBe('/auth/sign-in');
  });
});

describe('who owns an email (security audit run-1)', () => {
  test('a password set by someone who never verified the email does not survive the owner signing up and verifying', async () => {
    // Someone registers ali's address first, with their own password, and never verifies it.
    await call('/sign-up/email', { name: 'مجهول', email: 'ali@example.com', password: 'attacker-pass-1' });
    const squatterLink = linkIn(mail.sent.at(-1)!.html);

    // ali signs up with the same address, then opens the link that arrives.
    await call('/sign-up/email', { name: 'علي', email: 'ali@example.com', password: 'owner-pass-22' });
    const verified = await call(linkIn(mail.sent.at(-1)!.html));
    expect(verified.status).toBeLessThan(400);

    const users = await t.db.select().from(s.user);
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ name: 'علي', emailVerified: true });
    expect((await call('/sign-in/email', { email: 'ali@example.com', password: 'attacker-pass-1' }, { ip: '10.0.0.9' })).status).toBe(401);
    expect((await call('/sign-in/email', { email: 'ali@example.com', password: 'owner-pass-22' }, { ip: '10.0.0.8' })).status).toBe(200);
    // The first registrant's own link no longer verifies anything.
    await call(squatterLink);
    expect((await t.db.select().from(s.user))[0].name).toBe('علي');
  });

  test('a verified account is never replaced by a repeat sign-up', async () => {
    await signUpAndVerify('ali@example.com', 'owner-pass-22');
    await call('/sign-up/email', { name: 'مجهول', email: 'ali@example.com', password: 'attacker-pass-1' });
    expect((await call('/sign-in/email', { email: 'ali@example.com', password: 'owner-pass-22' })).status).toBe(200);
    expect((await call('/sign-in/email', { email: 'ali@example.com', password: 'attacker-pass-1' }, { ip: '10.0.0.9' })).status).toBe(401);
  });

  test('Google is not trusted blindly: it links only when Google says the email is verified', () => {
    const google = createAuth({
      db: t.db,
      email: mail,
      baseURL: BASE,
      secret: 'test-secret-'.padEnd(40, 'x'),
      google: { clientId: 'id', clientSecret: 'secret' },
    }).options;
    expect(JSON.stringify(google.account?.accountLinking ?? {})).not.toContain('google');
    expect(google.socialProviders?.google).toMatchObject({ requireEmailVerification: true });
  });
});

describe('sessions, limits and password reset', () => {
  test('the 6th sign-in within a minute from one IP is refused with 429', async () => {
    await signUpAndVerify();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await call('/sign-in/email', { email: 'ali@example.com', password: 'wrong-password' }, { ip: '10.9.9.9' })).status);
    }
    expect(statuses.slice(0, 5).every((st) => st !== 429)).toBe(true);
    expect(statuses[5]).toBe(429);
  });

  test('two devices stay signed in; a password reset signs both out', async () => {
    await signUpAndVerify();
    const a = cookieOf(await call('/sign-in/email', { email: 'ali@example.com', password: 'kalimat-sirr-1' }, { ip: '10.0.0.2' }));
    const b = cookieOf(await call('/sign-in/email', { email: 'ali@example.com', password: 'kalimat-sirr-1' }, { ip: '10.0.0.3' }));
    expect(await auth.api.getSession({ headers: new Headers({ cookie: a }) })).not.toBeNull();
    expect(await auth.api.getSession({ headers: new Headers({ cookie: b }) })).not.toBeNull();

    await call('/request-password-reset', { email: 'ali@example.com', redirectTo: '/auth/reset' });
    const reset = mail.sent.at(-1)!;
    expect(reset.subject).toBe('استعادة كلمة المرور');
    const token = resetTokenIn(reset.html);
    expect((await call('/reset-password', { token, newPassword: 'kalimat-jadida-2' })).status).toBe(200);

    expect(await auth.api.getSession({ headers: new Headers({ cookie: a }) })).toBeNull();
    expect(await auth.api.getSession({ headers: new Headers({ cookie: b }) })).toBeNull();
  });

  test('a reset link works only once', async () => {
    await signUpAndVerify();
    await call('/request-password-reset', { email: 'ali@example.com', redirectTo: '/auth/reset' });
    const token = resetTokenIn(mail.sent.at(-1)!.html);
    expect((await call('/reset-password', { token, newPassword: 'kalimat-jadida-2' })).status).toBe(200);
    const again = await call('/reset-password', { token, newPassword: 'kalimat-jadida-3' });
    expect(again.status).toBe(400);
    expect(await codeOf(again)).toBe('INVALID_TOKEN');
  });
});

describe('account settings', () => {
  async function signedIn() {
    await signUpAndVerify();
    return cookieOf(await call('/sign-in/email', { email: 'ali@example.com', password: 'kalimat-sirr-1' }));
  }

  test('getAccountInfo gives the name, email, join date and the ways I sign in', async () => {
    await signUpAndVerify();
    const [u] = await t.db.select().from(s.user);
    expect(await getAccountInfo(t.db, u.id)).toEqual({
      name: 'علي',
      email: 'ali@example.com',
      createdAt: u.createdAt,
      methods: ['email'],
      hasPassword: true,
    });
    await t.db.insert(s.account).values({ id: 'g', accountId: 'google-1', providerId: 'google', userId: u.id, createdAt: new Date(), updatedAt: new Date() });
    expect((await getAccountInfo(t.db, u.id))?.methods).toEqual(['email', 'google']);
    expect(await getAccountInfo(t.db, 'nobody')).toBeNull();
  });

  test('the join date is written in Arabic on the Riyadh calendar day', () => {
    expect(joinDate(new Date('2026-12-01T21:30:00Z'))).toBe('2 ديسمبر 2026');
  });

  test('changing the name straight through the API is held to the same name rules', async () => {
    const cookie = await signedIn();
    const bad = await call('/update-user', { name: 'زوروا https://evil.example' }, { cookie });
    expect(bad.status).toBe(400);
    expect(await codeOf(bad)).toBe('INVALID_NAME');
    expect((await call('/update-user', { name: '  علياء  ' }, { cookie })).status).toBe(200);
    const [u] = await t.db.select().from(s.user);
    expect(u.name).toBe('علياء');
  });

  test('deleting an email account needs its password, and a wrong one keeps the account', async () => {
    const cookie = await signedIn();
    const none = await call('/delete-user', {}, { cookie });
    expect(none.status).toBe(400);
    expect(await codeOf(none)).toBe('PASSWORD_REQUIRED');
    const wrong = await call('/delete-user', { password: 'not-my-password' }, { cookie });
    expect(wrong.status).toBe(400);
    expect(await codeOf(wrong)).toBe('INVALID_PASSWORD');
    expect(await t.db.select().from(s.user)).toHaveLength(1);
  });

  test('deleting with the password removes the user, every session and all reading data', async () => {
    const cookie = await signedIn();
    const [u] = await t.db.select().from(s.user);
    await t.db.insert(s.dailyActivity).values({ userId: u.id, day: '2026-12-01', pagesRead: 4 });
    await t.db.insert(s.userGoals).values({ userId: u.id, dailyPages: 20 });

    const res = await call('/delete-user', { password: 'kalimat-sirr-1' }, { cookie });
    expect(res.status).toBe(200);
    expect(await t.db.select().from(s.user)).toHaveLength(0);
    expect(await t.db.select().from(s.session)).toHaveLength(0);
    expect(await t.db.select().from(s.account)).toHaveLength(0);
    expect(await t.db.select().from(s.dailyActivity)).toHaveLength(0);
    expect(await t.db.select().from(s.userGoals)).toHaveLength(0);
    expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
  });

  test('an account without a password (Google) is deleted with a fresh session alone', async () => {
    const cookie = await signedIn();
    await t.db.update(s.account).set({ providerId: 'google', accountId: 'google-123', password: null });
    const res = await call('/delete-user', {}, { cookie });
    expect(res.status).toBe(200);
    expect(await t.db.select().from(s.user)).toHaveLength(0);
  });
});

describe('makeAdmin', () => {
  test('promotes an existing user and reports a missing one', async () => {
    await signUp();
    expect(await makeAdmin(t.db, 'ALI@example.com ')).toBe(true);
    const [u] = await t.db.select().from(s.user);
    expect(u.role).toBe('admin');
    expect(await makeAdmin(t.db, 'nobody@example.com')).toBe(false);
  });
});
