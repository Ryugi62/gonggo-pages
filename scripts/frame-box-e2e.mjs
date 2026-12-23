// 사용: node scripts/frame-box-e2e.mjs [그림 폴더] — PC 준비 상자의 나머지 상태(만드는 중, 다 됨, 3번 다 씀, 실패, AI 금지, 고른 대회 없음)를 동시에 연다
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd(), OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(R + '/package.json')('playwright-core');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer((q, r) => {
  let f = join(R, 'dist', decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`;
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), e = readdirSync(P).filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const b = await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') });
const G = 'g-84fd5de3', pool = await (await fetch(base + '/start/pool.json')).text();
const banned = [...new Set([...pool.matchAll(/"([a-z0-9][A-Za-z0-9_-]{5,80}-[0-9a-f]{8})"/g)].map((m) => m[1]))].find((s) => { const f = join(R, 'dist/g', s, 'index.html'); return existsSync(f) && /이 대회는 AI 사용이 금지|class="ai-badge no/.test(readFileSync(f, 'utf8')); });
const sec = { ok: true, slug: G, preview: { heading: '창의성', text: '쓸 것', truncated: false }, headings: ['창의성'], sections: [{ heading: '창의성', body: '예시 문장: [내 경험]에서 겪은 일을 풀어요' }] };
let n = 0, bad = 0;
const cases = [['만드는중', G, null, 1], ['다됨', G, sec, 1], ['다씀', G, { fallback: 'frame', reason: 'person_cap' }, 1], ['같은인터넷', G, { fallback: 'frame', reason: 'addr_cap' }, 1], ['실패', G, { fallback: 'frame', reason: 'rejected' }, 1], ['금지', banned, null, 0], ['없음', 'nope-00000000', null, 0]];
await Promise.all(cases.flatMap((c) => [['PC', 1280, 800], ['낮은창', 1280, 300], ['폰', 390, 664]].map(async ([nm, w, h]) => {
  const [tag, slug, reply, press] = c, ok = (t, v, m) => { n++; if (!v) { bad++; console.log('안 됨', nm, tag, t, JSON.stringify(m)); } };
  if (!slug) { ok('공고 찾기', false, 'AI 금지 공고 못 찾음'); return; }
  const x = await b.newContext({ viewport: { width: w, height: h } }), p = await x.newPage(); p.setDefaultTimeout(12000);
  await p.route('**/api/team/**', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { fallback: 'frame', reason: 'not_made' } }) : reply ? r.fulfill({ json: reply }) : undefined));
  try {
    await p.goto(`${base}/start/frame/?g=${slug}`, { waitUntil: 'load' }); await p.waitForFunction(() => [...document.querySelectorAll('.cta-bar')].some((q) => q.offsetHeight));
    if (press) { await p.click('#draft-make'); await p.waitForTimeout(600); }
    const s = await p.evaluate(() => { const v = [...document.querySelectorAll('.cta-bar')].filter((q) => q.offsetHeight), r = v[0].getBoundingClientRect(); return { count: v.length, pos: getComputedStyle(v[0]).position, l: Math.round(r.left), w: Math.round(r.width), b: Math.round(r.bottom), top: Math.round(r.top), btn: [...v[0].querySelectorAll('.cta,.copy-md')].filter((q) => q.offsetHeight).map((q) => [q.innerText, q.offsetWidth]), note: v[0].querySelector('.nogw')?.innerText, over: document.documentElement.scrollWidth - innerWidth }; });
    ok('상자 하나', s.count === 1 && s.over <= 0, s);
    if (nm === 'PC' && tag !== '없음') ok('340 상자', s.w === 340 && s.l === 830 && s.pos === 'sticky' && s.top >= 80 && s.top <= 81 && s.btn.every((q) => q[1] === 290), s);
    if (nm === '낮은창' && tag !== '없음') ok('상자', s.w === 340 && s.pos === 'static', s);
    if (nm === '폰') ok('하단 바', s.pos === 'fixed' && s.b === h, s);
    if (nm === 'PC') console.log(tag, s.btn.map((q) => q[0]).join(' / '), '|', s.note);
    if (OUT && nm !== '낮은창') await p.screenshot({ path: `${OUT}/${nm}-${tag}.png` });
  } catch (q) { ok('끝까지', false, q.message.split('\n')[0]); }
  await x.close();
})));
await b.close(); server.close(); console.log(`확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
