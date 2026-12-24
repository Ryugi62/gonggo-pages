// 12/25 겹친 괄호 제목 눌러 보기 — 사용: node scripts/paren-title-e2e.mjs [주소] [all].
// 주소가 없으면 dist를 띄운다. 볼 것: 상세 제목과 준비 화면 제목에 짝 없는 괄호 0, 상세 제목 = core titleNameFull(원래 이름).
// 기본은 괄호가 두 겹이거나 짝이 깨진 이름 전부 + 본보기를 크롬·사파리 엔진, 폰 390·320·PC 1280에서. all이면 준비 화면을 열린 공고 전부(크롬 폰 390).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd(), DIST = process.env.GK_DIST ?? join(R, 'dist');   // 볼 판 자리(GK_DIST=/tmp/gk-dist-review-paren)
const { chromium, webkit } = createRequire(R + '/package.json')('playwright-core');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
let base = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null, server;
const ALLMODE = process.argv.includes('all');
if (!base) {
  server = createServer((q, r) => {
    let f = join(DIST, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
}
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), dirs = readdirSync(P);
const e = dirs.filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const cr = await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') });
const wkDir = dirs.filter((x) => x.startsWith('webkit-')).sort().at(-1);
const wk = wkDir ? await webkit.launch({ executablePath: join(P, wkDir, 'pw_run.sh') }) : null;
const { titleNameFull } = await import(process.env.GK_CORE ?? '@gonggokok/core');   // 고친 공용 코드가 아직 main에 없으면 GK_CORE=~/dev/gonggokok-paren/packages/core/src/index.ts
const raw = JSON.parse(readFileSync('data/listings.json', 'utf8'));
const L = Array.isArray(raw) ? raw : raw.listings;
const pool = new Set(JSON.parse(readFileSync(join(DIST, 'start/pool.json'), 'utf8')).map((r) => r[0]));
const bal = (s) => { let k = 0; for (const c of s) { if (c === '(' || c === '（') k++; else if (c === ')' || c === '）') { k--; if (k < 0) return false; } } return k === 0; };
const nested = (s) => /[(（][^)）]*[(（]/.test(s) || !bal(s);
const REF = ['2027-ba1e7b79', 'ai-3-kodica-fb6697ba', '4-ai-01-31-2314507f', '2026-ab01967d', '2026-22d0fcdd', '2026-k-da7684b3', '1-mom-dd4755c8', '2026-6ecf5d36'];
const byslug = new Map(L.map((l) => [l.slug, l]));
const live = (s) => existsSync(join(DIST, 'g', s, 'index.html'));
const list = ALLMODE ? [...pool] : [...new Set([...REF, ...L.filter((l) => nested(l.name ?? '') && live(l.slug)).map((l) => l.slug)])];
let n = 0, bad = 0;
const ok = (w, c, more = '') => { n++; if (!c) { bad++; console.log('안 됨', w, more); } };
const SIZES = ALLMODE ? [['폰390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]] : [['폰390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['폰320', { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }], ['PC1280', { viewport: { width: 1280, height: 800 } }]];
const ENGINES = ALLMODE ? [['크롬', cr]] : [['크롬', cr], ['사파리', wk]].filter((x) => x[1]);
for (const [eng, b] of ENGINES) for (const [size, opt] of SIZES) {
  const c = await b.newContext({ ...(eng === '사파리' ? { viewport: opt.viewport } : opt), locale: 'ko-KR' }), p = await c.newPage(); p.setDefaultTimeout(10000);
  await p.route(/\/api\//, (r) => r.fulfill({ status: 429, json: { error: 'rate' } }));
  for (const s of list) {
    const l = byslug.get(s); if (!l) continue;
    if (!ALLMODE && live(s)) {
      await p.goto(`${base}/g/${s}/`, { waitUntil: 'domcontentloaded' });
      const h = (await p.locator('h1').first().innerText()).trim();
      ok(`${eng} ${size} 상세 ${s}`, bal(h) && h === titleNameFull(l.name), h);
    }
    if (pool.has(s)) {
      await p.goto(`${base}/start/frame/?g=${s}`, { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => [...document.querySelectorAll('h1')].some((x) => x.offsetParent && /이에요|요$/.test(x.textContent ?? '')), null, { timeout: 8000 }).catch(() => {});
      const h2 = (await p.locator('h1:visible').first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
      ok(`${eng} ${size} 준비 ${s}`, bal(h2) && h2.includes(titleNameFull(l.name).slice(0, 8)), h2);
    }
  }
  await c.close();
}
console.log(`${ALLMODE ? '준비 화면 전부' : '겹친 괄호'} ${list.length}쪽 · ${n}번 · 안 됨 ${bad}`);
await cr.close(); if (wk) await wk.close(); server?.close();
process.exit(bad ? 1 : 0);
