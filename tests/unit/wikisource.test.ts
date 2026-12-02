import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createWikisource, pageUrl } from '../../scripts/books/wikisource';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'kymk-ws-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const parsed = (title: string, text: string) => Response.json({ parse: { title, text } });

/** A fake fetch that answers from a list, and records the page each request asked for. */
function fakeFetch(answers: (() => Response)[]) {
  const asked: string[] = [];
  const fetch = (async (url: string | URL) => {
    asked.push(new URL(url).searchParams.get('page') ?? '');
    const next = answers.shift();
    if (!next) throw new Error('unexpected request');
    return next();
  }) as typeof globalThis.fetch;
  return { fetch, asked };
}

function setup(answers: (() => Response)[]) {
  const sleeps: number[] = [];
  const { fetch, asked } = fakeFetch(answers);
  const ws = createWikisource({ fetch, cacheDir: dir, delayMs: 2000, sleep: async (ms) => void sleeps.push(ms) });
  return { ws, sleeps, asked };
}

describe('createWikisource', () => {
  test('a cached page is read from disk without a request', async () => {
    const first = setup([() => parsed('البخلاء', '<p>نص</p>')]);
    expect(await first.ws.page('البخلاء')).toEqual({ title: 'البخلاء', html: '<p>نص</p>' });

    const second = setup([]);
    expect(await second.ws.page('البخلاء')).toEqual({ title: 'البخلاء', html: '<p>نص</p>' });
    expect(second.asked).toEqual([]);
  });

  test('waits delayMs between two network requests', async () => {
    const { ws, sleeps, asked } = setup([() => parsed('أ', '<p>أ</p>'), () => parsed('ب', '<p>ب</p>')]);
    await ws.page('أ');
    await ws.page('ب');
    expect(asked).toEqual(['أ', 'ب']);
    expect(sleeps).toEqual([2000]);
  });

  test('retries 429 and 5xx with growing waits, then succeeds', async () => {
    const { ws, sleeps } = setup([
      () => new Response('You are making too many requests', { status: 429 }),
      () => new Response('busy', { status: 503 }),
      () => parsed('أ', '<p>أ</p>'),
    ]);
    expect((await ws.page('أ')).html).toBe('<p>أ</p>');
    expect(sleeps).toEqual([4000, 8000]);
  });

  test('gives up after 5 failures with an error naming the page', async () => {
    const { ws } = setup(Array.from({ length: 5 }, () => () => new Response('', { status: 429 })));
    await expect(ws.page('الأغاني')).rejects.toThrow('تعذّر جلب «الأغاني» من ويكي مصدر بعد 5 محاولات (HTTP 429)');
  });

  test('a missing page throws «الصفحة غير موجودة في ويكي مصدر: <title>»', async () => {
    const { ws } = setup([() => Response.json({ error: { code: 'missingtitle', info: "The page you specified doesn't exist." } })]);
    await expect(ws.page('سيرة عنترة')).rejects.toThrow('الصفحة غير موجودة في ويكي مصدر: سيرة عنترة');
  });

  test('follows a redirect and reports the real title', async () => {
    const { ws } = setup([() => parsed('سيرة ابن هشام', '<p>نص</p>')]);
    expect((await ws.page('السيرة النبوية لابن هشام')).title).toBe('سيرة ابن هشام');
  });

  test("indexLinks keeps the index's order, skips the header's previous/next links and anything outside the book", async () => {
    const html = `<div class="mw-parser-output">
      <div class="wst-header ws-noexport noprint"><a href="/wiki/x" title="كليلة ودمنة/باب الفحص عن أمر دمنة">→</a></div>
      <ul>
        <li><a href="/wiki/a" title="كليلة ودمنة/باب مقدمة الكتاب">مقدمة</a></li>
        <li><a href="/wiki/b" title="كليلة ودمنة/باب الأسد والثور">الأسد</a></li>
        <li><a href="/wiki/c" title="مؤلف:ابن المقفع">ابن المقفع</a></li>
        <li><a href="/wiki/a" title="كليلة ودمنة/باب مقدمة الكتاب">مرة ثانية</a></li>
        <li><a href="/w/index.php?redlink=1" class="new" title="كليلة ودمنة/باب ناقص (الصفحة غير موجودة)">ناقص</a></li>
        <li><a href="/wiki/d" title="كليلة ودمنة/باب الحمامة المطوقة">الحمامة</a></li>
      </ul></div>`;
    const { ws } = setup([() => parsed('كليلة ودمنة', html)]);
    expect(await ws.indexLinks('كليلة ودمنة')).toEqual([
      'كليلة ودمنة/باب مقدمة الكتاب',
      'كليلة ودمنة/باب الأسد والثور',
      'كليلة ودمنة/باب الحمامة المطوقة',
    ]);
  });
});

test('pageUrl keeps the slashes between a book and its chapter', () => {
  expect(pageUrl('كليلة ودمنة/باب الحمامة المطوقة')).toBe(
    `https://ar.wikisource.org/wiki/${encodeURIComponent('كليلة_ودمنة')}/${encodeURIComponent('باب_الحمامة_المطوقة')}`,
  );
});
