import { htmlToBlocks } from './clean';
import { createWikisource } from './wikisource';
const ws = createWikisource({ cacheDir: '.cache/wikisource' });
for (const t of process.argv.slice(2)) {
  const blocks = htmlToBlocks((await ws.page(t)).html);
  const words = blocks.reduce((n, b) => n + b.text.split(' ').length, 0);
  console.log(`${t}: ${blocks.length} blocks, ${words} words`);
  console.log('   ' + blocks.slice(0, 5).map((b) => `[${b.kind}] ${b.text.slice(0, 60)}`).join('\n   '));
}
