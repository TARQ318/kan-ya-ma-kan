import { htmlToBlocks } from './clean';
import { createWikisource } from './wikisource';
const ws = createWikisource({ cacheDir: '.cache/wikisource' });
for (const t of process.argv.slice(2)) {
  const blocks = htmlToBlocks((await ws.page(t)).html);
  const short = blocks.filter((b) => b.text.split(' ').length <= 6).map((b) => b.text);
  console.log(`${t}: ${blocks.length} blocks; short: ${short.slice(0, 40).join(' ¦ ')}`);
}
