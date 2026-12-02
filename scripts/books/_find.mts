import { parse } from 'node-html-parser';
import { createWikisource } from './wikisource';
const ws = createWikisource({ cacheDir: '.cache/wikisource' });
const [pattern, ...titles] = process.argv.slice(2);
const re = new RegExp(pattern);
for (const t of titles) {
  const p = await ws.page(t);
  const root = parse(p.html);
  for (const el of root.querySelectorAll('#toc, .toc')) el.remove();
  const hs = root.querySelectorAll('h2, h3, h4').map((h) => `${h.tagName}:${h.text.trim()}`);
  const hits = hs.filter((h) => re.test(h));
  console.log(`${t} | ${(p.html.length / 1024).toFixed(0)}KB | headings ${hs.length} | hits ${hits.length}`);
  console.log('   ' + hits.slice(0, 40).join(' ¦ '));
}
