import { parse } from 'node-html-parser';
import { createWikisource } from './wikisource';
const ws = createWikisource({ cacheDir: '.cache/wikisource' });
for (const t of process.argv.slice(2)) {
  try {
    const p = await ws.page(t);
    const root = parse(p.html);
    for (const el of root.querySelectorAll('#toc, .toc')) el.remove();
    const h = (n: number) => root.querySelectorAll('h' + n).map((x) => x.text.trim());
    const [h2, h3, h4] = [h(2), h(3), h(4)];
    console.log(`${t} | ${(p.html.length / 1024).toFixed(0)}KB | h2 ${h2.length} h3 ${h3.length} h4 ${h4.length}`);
    console.log(`   h2: ${h2.slice(0, 8).join(' ¦ ')}`);
    if (h3.length) console.log(`   h3: ${h3.slice(0, 8).join(' ¦ ')}`);
  } catch (e) { console.log(`${t} | ERROR ${(e as Error).message}`); }
}
