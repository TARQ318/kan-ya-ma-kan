import { parse } from 'node-html-parser';
import { createWikisource } from './wikisource';
const ws = createWikisource({ cacheDir: '.cache/wikisource' });
for (const t of process.argv.slice(2)) {
  try {
    const p = await ws.page(t);
    const root = parse(p.html);
    const h2 = root.querySelectorAll('h2').map((h) => h.text.trim());
    const h3 = root.querySelectorAll('h3').length;
    const links = await ws.indexLinks(t);
    console.log(`${t}${p.title !== t ? ' → ' + p.title : ''} | ${(p.html.length / 1024).toFixed(0)}KB | h2 ${h2.length} h3 ${h3} | links ${links.length}`);
    console.log(`   h2: ${h2.slice(0, 5).join(' ¦ ')}`);
    console.log(`   links: ${links.slice(0, 4).map((l) => l.slice(p.title.length)).join(' ¦ ')}${links.length > 4 ? ' … ' + links.at(-1)!.slice(p.title.length) : ''}`);
  } catch (e) { console.log(`${t} | ERROR ${(e as Error).message}`); }
}
