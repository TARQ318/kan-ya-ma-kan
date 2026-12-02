import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

/**
 * Reads Arabic Wikisource pages through the MediaWiki parse API, politely: one request at a
 * time, `delayMs` apart, growing waits after a refusal (429) or a server error, and every
 * page kept on disk so a re-run asks for nothing it already has.
 */

const API = 'https://ar.wikisource.org/w/api.php';
const USER_AGENT = 'kymk-books/1.0 (free Arabic reading site)';
const ATTEMPTS = 5;

export type WsPage = { title: string; html: string };
export type Wikisource = { page(title: string): Promise<WsPage>; indexLinks(title: string): Promise<string[]> };

/** The page's address on the site, for the book's «المصدر» link. */
export const pageUrl = (title: string) =>
  `https://ar.wikisource.org/wiki/${title.replace(/ /g, '_').split('/').map(encodeURIComponent).join('/')}`;

export function createWikisource(opts: {
  fetch?: typeof fetch;
  cacheDir: string;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}): Wikisource {
  const doFetch = opts.fetch ?? fetch;
  const delayMs = opts.delayMs ?? 2000;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let usedNetwork = false;

  async function download(title: string): Promise<WsPage> {
    if (usedNetwork) await sleep(delayMs);
    usedNetwork = true;
    const url = new URL(API);
    for (const [k, v] of Object.entries({ action: 'parse', page: title, prop: 'text', formatversion: '2', redirects: '1', format: 'json' })) {
      url.searchParams.set(k, v);
    }
    let status = 0;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const res = await doFetch(url, { headers: { 'user-agent': USER_AGENT } });
      status = res.status;
      if (res.ok) {
        const body = (await res.json()) as { parse?: { title: string; text: string }; error?: { code: string; info: string } };
        if (body.error?.code === 'missingtitle') throw new Error(`الصفحة غير موجودة في ويكي مصدر: ${title}`);
        if (!body.parse) throw new Error(`ويكي مصدر: ${body.error?.info ?? 'رد غير متوقع'} (${title})`);
        return { title: body.parse.title, html: body.parse.text };
      }
      if (status !== 429 && status < 500) break;
      if (attempt < ATTEMPTS - 1) await sleep(delayMs * 2 ** (attempt + 1));
    }
    throw new Error(`تعذّر جلب «${title}» من ويكي مصدر بعد ${ATTEMPTS} محاولات (HTTP ${status})`);
  }

  async function page(title: string): Promise<WsPage> {
    const file = path.join(opts.cacheDir, `${createHash('sha1').update(title).digest('hex')}.json`);
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as WsPage;
    const fetched = await download(title);
    mkdirSync(opts.cacheDir, { recursive: true });
    writeFileSync(file, JSON.stringify(fetched));
    return fetched;
  }

  /** The book's own pages that its index links to, in the index's order (red links and the header skipped). */
  async function indexLinks(title: string): Promise<string[]> {
    const index = await page(title);
    const root = parse(index.html);
    for (const el of root.querySelectorAll('.wst-header, .ws-noexport, .noprint, #toc, a.new')) el.remove();
    const prefix = `${index.title}/`;
    const links = root
      .querySelectorAll('a[title]')
      .map((a) => a.getAttribute('title') ?? '')
      .filter((t) => t.startsWith(prefix));
    return [...new Set(links)];
  }

  return { page, indexLinks };
}
