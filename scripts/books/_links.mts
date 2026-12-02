import { parse } from 'node-html-parser';
import { createWikisource } from './wikisource';
const ws = createWikisource({ cacheDir: '.cache/wikisource' });
const [pattern, ...titles] = process.argv.slice(2);
for (const t of titles) {
  const p = await ws.page(t);
  const as = parse(p.html).querySelectorAll('a[title]').map((a) => `${a.getAttribute('title')} = ${a.text.trim()}`).filter((x) => x.startsWith(p.title + '/'));
  const hits = as.filter((x) => new RegExp(pattern).test(x));
  console.log(`${t}: ${as.length} links; hits: ${hits.map((h) => h.slice(p.title.length)).join(' ¦ ')}`);
}
