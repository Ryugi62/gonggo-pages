// SPEC §79 AC-79-4 — 폭 320에서 시각, 날짜와 요일, 쉼표 든 수가 두 줄로 갈라진 곳을 센다.
// 사용: node scripts/keep-parts-e2e.mjs [주소] [--all] — 주소가 없으면 dist, --all은 상세 전체(없으면 부문 마감과 장학, 12/24에 걸린 쪽).
// PW=<playwright-core 폴더>로 옛 사파리 엔진(26.4)과 짝이 맞는 도구를 고른다. 최신 엔진 하나로만 재면 0으로 보인다. ENGINE=chromium이면 크롬. OUT=<파일>에 결과.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW), args = process.argv.slice(2), all = args.includes('--all');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let base = args.find((a) => a.startsWith('http'))?.replace(/\/$/, ''), server;
if (!base) {
  server = createServer((q, r) => {
    let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
}
const slugs = readdirSync('dist/g').filter((s) => existsSync(`dist/g/${s}/index.html`));
const KNOWN = ['g-08d518bb', '1-9d9ea7f9', '1-1c6e6c3b', 'detecting-hidden-underground-utilities-for-safer-216f9cf7', 'nh-n-15-044b8baf'];
const paths = (all ? slugs : slugs.filter((s) => KNOWN.includes(s) || /data-trk=|"category":"장학"/.test(readFileSync(`dist/g/${s}/index.html`, 'utf8')))).map((s) => `/g/${s}/`);
if (all) paths.push(...['/', '/week/', ...readdirSync('dist/c').map((c) => `/c/${c}/`), ...readdirSync('dist/c/contest').filter((c) => !c.includes('.')).map((c) => `/c/contest/${c}/`)].filter((u) => existsSync(`dist${u}index.html`)));
const LIVE = ['/find/', '/find/?q=' + encodeURIComponent('올림피아드'), '/me/', '/check/', '/start/review/'];   // 화면에서 줄을 그리는 곳
paths.push(...LIVE);
const engine = pw[process.env.ENGINE ?? 'webkit'];
let b = await engine.launch(), ver = b.version(), next = 0, limit = 0; const res = {}, fail = [];
const look = () => {
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let line = '';
  const RE = [['시각', /\d{1,2}:\d{2}/g], ['날짜', /(?:\d{1,2}월\u00a0)?\d{1,2}일\u2060?\([일월화수목금토]\)/g], ['수', /\d{1,3}(?:,\d{3})+/g]];
  for (let t; (t = w.nextNode());) {
    if (!t.parentElement?.getClientRects().length || /SCRIPT|STYLE/.test(t.parentElement.tagName)) continue;
    for (const [k, re] of RE) for (const m of t.data.matchAll(re)) {
      const g = document.createRange(); g.setStart(t, m.index); g.setEnd(t, m.index + m[0].length);
      const y = [...g.getClientRects()].filter((x) => x.width > 0).map((x) => x.top);
      if (y.length && Math.max(...y) - Math.min(...y) > 5) out.push(`${k} ${m[0]} <${t.parentElement.closest('section,aside,ul,details')?.className || t.parentElement.tagName}>`);
    }
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push('밀림');
  return out;
};
async function worker() {
  const ctx = await b.newContext({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, hasTouch: true });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(base) && !/\/intent\/|\/api\/|\.png/.test(r.request().url()) ? r.continue() : r.abort()));
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  while (next < limit) {
    const u = paths[next++];
    try { await p.goto(base + u, { waitUntil: 'domcontentloaded' }); if (LIVE.includes(u)) { if (u === '/me/') { await p.evaluate((x) => localStorage.setItem('gk_saved', JSON.stringify(x)), slugs.filter((_, i) => i % 40 === 0).concat(KNOWN, 'g-1fa3b387')); await p.reload(); } await p.waitForTimeout(1200); if (process.env.SHOW) console.log(u, '줄', await p.locator('.row').count(), '묶음', await p.locator('.row .nb').count()); }
      const o = await p.evaluate(look); res[u] = o;
      if (!LIVE.includes(u) && u.startsWith('/g/') && await p.locator('#cal-add:visible').count()) { await p.click('#cal-add'); await p.waitForSelector('dialog[open]'); o.push(...(await p.evaluate(look)).filter((x) => !o.includes(x)).map((x) => `${x} 캘린더 창`)); } if (o.length) console.log(u, o.join(' | ')); }
    catch (e) { fail.push(u); console.log('못 잼', u, String(e).slice(0, 80)); }
  }
  await ctx.close();
}
const end = paths.length, cut = 250;   // 옛 엔진은 쪽을 많이 열면 꺼진다 — 250쪽마다 새로 켠다
for (let stop = 0; stop < end;) { stop = Math.min(end, stop + cut); limit = stop; await Promise.all(Array.from({ length: 3 }, worker)); await b.close(); if (stop < end) b = await engine.launch(); }
const hit = Object.values(res).filter((o) => o.length), by = (k) => Object.values(res).filter((o) => o.some((x) => x.startsWith(k))).length;
const sum = `${process.env.ENGINE ?? 'webkit'} ${ver} · 쪽 ${Object.keys(res).length}/${paths.length} · 걸린 쪽 ${hit.length} (시각 ${by('시각')}, 날짜 ${by('날짜')}, 수 ${by('수')}, 밀림 ${by('밀림')}) · 못 잼 ${fail.length}`;
console.log(sum); if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ sum, base, res, fail }, null, 1));
server?.close(); process.exit(hit.length || fail.length ? 1 : 0);
