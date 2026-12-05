import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/test-db';
import * as s from '@/lib/db/schema';
import { seed } from '../../scripts/seed';
import { saveChapters } from '@/lib/reading/chapters';
import { recordProgress } from '@/lib/reading/progress';
import { getAdminStats } from '@/lib/admin/stats';
import { listRecentMembers } from '@/lib/admin/members';
import { getAdminBook, listAdminBooks, updateBook } from '@/lib/admin/books';
import { createMemorySender, createThrottledSender } from '@/lib/email/sender';

let t: TestDb;
const words = (n: number) => Array.from({ length: n }, (_, i) => `كلمة${i}`).join(' ');
// 2026-12-10, 09:00 in Riyadh.
const NOW = new Date('2026-12-10T06:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);

beforeAll(async () => {
  t = await createTestDb();
  await seed(t.db);
  for (const slug of ['kalila-wa-dimna', 'riyad-al-salihin']) {
    const [book] = await t.db.select().from(s.books).where(eq(s.books.slug, slug));
    await saveChapters(t.db, book.id, [{ title: 'الأول', text: words(1250) }]); // 5 pages each
  }
  await t.db.insert(s.user).values([
    { id: 'old', name: 'قديم', email: 'old@example.com', createdAt: daysAgo(30) },
    { id: 'new', name: 'جديد', email: 'new@example.com', createdAt: daysAgo(2) },
    { id: 'idle', name: 'ساكت', email: 'idle@example.com', createdAt: daysAgo(1) },
  ]);
  // old: read 3 pages today and 4 five days ago; new: 2 pages today. Both opened kalila; old also riyad.
  await recordProgress(t.db, 'old', { slug: 'riyad-al-salihin', page: 2, counted: 4 }, daysAgo(5));
  await recordProgress(t.db, 'old', { slug: 'kalila-wa-dimna', page: 3, counted: 3 }, NOW);
  await recordProgress(t.db, 'new', { slug: 'kalila-wa-dimna', page: 2, counted: 2 }, NOW);
  // Too old for «this week».
  await recordProgress(t.db, 'old', { slug: 'riyad-al-salihin', page: 3, counted: 9 }, daysAgo(8));

  // Sign-ins: old by email (session used today), new by Google (yesterday), idle by email (yesterday, never read).
  await t.db.insert(s.account).values([
    { id: 'a-old', accountId: 'old', providerId: 'credential', userId: 'old' },
    { id: 'a-new', accountId: 'g-new', providerId: 'google', userId: 'new' },
    { id: 'a-idle', accountId: 'idle', providerId: 'credential', userId: 'idle' },
  ]);
  await t.db.insert(s.session).values([
    { id: 's-old', token: 't-old', userId: 'old', expiresAt: daysAgo(-30), createdAt: daysAgo(3), updatedAt: NOW },
    { id: 's-new', token: 't-new', userId: 'new', expiresAt: daysAgo(-30), createdAt: daysAgo(1), updatedAt: daysAgo(1) },
    { id: 's-idle', token: 't-idle', userId: 'idle', expiresAt: daysAgo(-30), createdAt: daysAgo(1), updatedAt: daysAgo(1) },
  ]);

  // Three account emails today.
  const mail = createThrottledSender(createMemorySender(), t.db, { perRecipient: 5, perDay: 90, now: () => NOW.getTime() });
  for (const to of ['a@example.com', 'b@example.com', 'c@example.com']) await mail.send({ to, subject: 's', html: '', text: '' });
});
afterAll(async () => {
  await t.close();
});

describe('getAdminStats', () => {
  test('people, readers and pages for today and the last 7 days (Riyadh days)', async () => {
    const stats = await getAdminStats(t.db, NOW);
    expect(stats.users).toEqual({ total: 3, newThisWeek: 2 });
    expect(stats.readers).toEqual({ today: 2, week: 2 });
    expect(stats.pages).toEqual({ today: 5, week: 9 });
  });

  test('the most-read books, by how many people opened them', async () => {
    const stats = await getAdminStats(t.db, NOW);
    expect(stats.topBooks.map((b) => [b.slug, b.readers])).toEqual([
      ['kalila-wa-dimna', 2],
      ['riyad-al-salihin', 1],
    ]);
    expect(stats.topBooks[0].title).toBe('كليلة ودمنة');
  });

  test('account emails sent today against the daily cap', async () => {
    const stats = await getAdminStats(t.db, NOW);
    expect(stats.emails).toEqual({ today: 3, cap: 90 });
  });
});

describe('recent members («who came in»)', () => {
  test('newest first, with their last visit (Riyadh day), how they sign in and pages read', async () => {
    const members = await listRecentMembers(t.db);
    expect(members).toEqual([
      { name: 'ساكت', email: 'id…@example.com', joinedAt: daysAgo(1), lastSeenDay: '2026-12-09', methods: ['email'], pages: 0 },
      { name: 'جديد', email: 'ne…@example.com', joinedAt: daysAgo(2), lastSeenDay: '2026-12-10', methods: ['google'], pages: 2 },
      { name: 'قديم', email: 'ol…@example.com', joinedAt: daysAgo(30), lastSeenDay: '2026-12-10', methods: ['email'], pages: 16 },
    ]);
  });

  test('a member with no session and no reading has no last visit', async () => {
    await t.db.insert(s.user).values({ id: 'ghost', name: 'غائب', email: 'g@example.com', createdAt: NOW });
    try {
      const [ghost] = await listRecentMembers(t.db);
      expect(ghost).toMatchObject({ name: 'غائب', email: 'g…@example.com', lastSeenDay: null, methods: [], pages: 0 });
    } finally {
      await t.db.delete(s.user).where(eq(s.user.id, 'ghost'));
    }
  });

  test('shows at most the given number of members', async () => {
    expect(await listRecentMembers(t.db, 2)).toHaveLength(2);
  });
});

describe('books in the admin', () => {
  test('lists every book with its section, status and readers', async () => {
    const list = await listAdminBooks(t.db);
    const kalila = list.find((b) => b.slug === 'kalila-wa-dimna');
    expect(kalila).toMatchObject({ title: 'كليلة ودمنة', status: 'published', readers: 2 });
    expect(kalila?.sectionName).toBeTruthy();
  });

  test('saves a new description, section and status', async () => {
    const [travels] = await t.db.select().from(s.sections).where(eq(s.sections.slug, 'travels'));
    const result = await updateBook(t.db, 'riyad-al-salihin', { description: '  وصف جديد  ', sectionId: travels.id, status: 'hidden' }, NOW);
    expect(result).toBe('saved');
    const book = await getAdminBook(t.db, 'riyad-al-salihin');
    expect(book).toMatchObject({ description: 'وصف جديد', sectionId: travels.id, status: 'hidden' });
  });

  test('publishing a draft stamps its first publish date once', async () => {
    const [draft] = await t.db
      .update(s.books)
      .set({ status: 'draft', publishedAt: null })
      .where(eq(s.books.slug, 'kalila-wa-dimna'))
      .returning();
    await updateBook(t.db, draft.slug, { description: draft.description, sectionId: draft.sectionId, status: 'published' }, NOW);
    const [after] = await t.db.select().from(s.books).where(eq(s.books.slug, draft.slug));
    expect(after.publishedAt?.toISOString()).toBe(NOW.toISOString());

    await updateBook(t.db, draft.slug, { description: draft.description, sectionId: draft.sectionId, status: 'published' }, daysAgo(-1));
    const [again] = await t.db.select().from(s.books).where(eq(s.books.slug, draft.slug));
    expect(again.publishedAt?.toISOString()).toBe(NOW.toISOString());
  });

  test('refuses an unknown book or section', async () => {
    expect(await updateBook(t.db, 'no-such-book', { description: '', sectionId: 1, status: 'published' }, NOW)).toBe('not-found');
    expect(await updateBook(t.db, 'kalila-wa-dimna', { description: '', sectionId: 99999, status: 'published' }, NOW)).toBe('bad-section');
  });
});
