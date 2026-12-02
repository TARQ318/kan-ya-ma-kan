import { createWikisource } from './wikisource';
const ws = createWikisource({ cacheDir: '.cache/wikisource' });
const p = await ws.page(process.argv[2]);
const body = p.html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<div class="wst-header[\s\S]*?<\/div><\/div><\/div>/, '');
const i = body.indexOf('يوم');
console.log(body.slice(Math.max(0, i - 600), i + 900));
console.log('--- tags:', JSON.stringify([...body.matchAll(/<(\w+)[ >]/g)].reduce((a, m) => ((a[m[1]] = (a[m[1]] ?? 0) + 1), a), {} as Record<string, number>)));
