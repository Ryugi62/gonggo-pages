// 사용: node scripts/time-wrap-e2e.mjs [주소] — 장학 쪽과 장학 목록에서 시각(18:00)이 두 줄로 갈라지는 곳, 제목의 신청 신청을 센다(12/24).
// 주소가 없으면 dist를 띄운다.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd();
const { chromium, webkit } = createRequire(R + '/package.json')('playwright-core');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let base = process.argv[2], server;
if (!base) {
  server = createServer((q, r) => {
    let f = join(R, 'dist', decodeURIComponent(new URL(q.url, 'http://x').pathname));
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
const raw = JSON.parse(readFileSync('data/listings.json', 'utf8'));
const L = Array.isArray(raw) ? raw : raw.listings;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
const paths = ['/c/scholarship/', ...L.filter((l) => l.category === '장학' && (!l.deadline || l.deadline >= today)).map((l) => `/g/${l.slug}/`)];
let n = 0, bad = 0;
for (const [eng, b] of [['크롬', cr], ['사파리', wk]].filter((x) => x[1])) for (const w of [320, 360]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 640 }, isMobile: eng === '크롬', hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  for (const path of paths) {
    await p.goto(base + path, { waitUntil: 'load' });
    for (const open of [false, true]) {
    if (open) { const bt = p.getByRole('button', { name: '캘린더에 담기' }).first(); if (!(await bt.count())) continue; await bt.click(); await p.waitForTimeout(250); }
    const r = await p.evaluate(() => {
      const out = [];
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t; (t = tw.nextNode());) {
        const el = t.parentElement; if (!el || !el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
        for (const m of t.data.matchAll(/\d{1,2}:\d{2}/g)) {
          const rg = document.createRange(); rg.setStart(t, m.index); rg.setEnd(t, m.index + m[0].length);
          const tops = new Set([...rg.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top)));
          if (tops.size > 1) out.push(`${m[0]} 갈라짐: ${t.data.slice(0, 60)}`);
        }
      }
      if (/신청 신청 자격/.test(document.title)) out.push('제목 ' + document.title);
      return out;
    });
    n++; if (r.length) { bad++; console.log(eng, w, path, open ? '캘린더 창' : '', r.join(' | ')); }
    }
  }
  await ctx.close();
}
console.log(`쪽 ${n}번, 걸린 쪽 ${bad}`);
await cr.close(); await wk?.close(); server?.close();
process.exit(bad ? 1 : 0);
