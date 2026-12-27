// SPEC §79 AC-79-4 — 폭 320에서 시각, 날짜와 요일, 쉼표 든 수가 두 줄로 갈라진 곳을 센다.
// 사용: node scripts/keep-parts-e2e.mjs [주소] [--all] — 주소가 없으면 dist, --all은 dist의 모든 화면(없으면 부문 마감과 장학, 12/24에 걸린 쪽).
// PW=<playwright-core 폴더>로 옛 사파리 엔진(26.4)과 짝이 맞는 도구를 고른다. 최신 엔진 하나로만 재면 0으로 보인다. ENGINE=chromium이면 크롬. OUT=<파일>에 결과. WIDTH=<폭>(기본 320), THEME=dark면 검은 테마.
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
if (all) {   // 12/26 — 상세만이 아니라 dist의 모든 화면(공고 읽는 법 /g/*/read/, 목록, 캘린더, 안내, 약관)을 잰다. 읽는 법 쪽 600쪽이 빠져 있었다
  const walk = (d) => readdirSync(`dist${d}`, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}${e.name}/`) : e.name === 'index.html' ? [d] : []));
  const seen = new Set([...paths, '/find/', '/me/', '/check/', '/start/review/']); paths.push(...walk('/').filter((u) => !seen.has(u)));
}
if (process.env.PATHS) paths.splice(0, paths.length, ...process.env.PATHS.split(','));   // 몇 쪽만 볼 때(쉼표로)
const [SI, SN] = (process.env.SHARD ?? '1/1').split('/').map(Number);   // 12/27 — SHARD=2/4면 네 묶음 가운데 둘째만. 한꺼번에 띄워 전체를 빨리 잰다(묶음은 서로 겹치지 않고 합치면 전체)
const LIVE = ['/find/', '/find/?q=' + encodeURIComponent('올림피아드'), '/me/', '/check/', '/start/review/'];   // 화면에서 줄을 그리는 곳
if (!process.env.PATHS) paths.push(...LIVE);
if (SN > 1) paths.splice(0, paths.length, ...paths.filter((_, i) => i % SN === SI - 1));
const W = Number(process.env.WIDTH ?? 320);   // 12/27 — WIDTH=1280처럼 넓은 화면도(사파리 PC 1280에서 동의 글 날( 이 갈렸다). THEME=dark면 검은 테마
const engine = pw[process.env.ENGINE ?? 'webkit'];
let b = await engine.launch(), ver = b.version(), next = 0, limit = 0; const res = {}, fail = [];
const look = () => {
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  document.querySelectorAll('[id$="-form"][hidden]').forEach((f) => { f.hidden = false; });   // 12/27 — 줄을 눌러 펼치는 폼(메일 받기, 읽어 달라기)의 동의 글도 잰다. 접힌 채로는 안 보여 날( 걸림을 놓쳤다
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
  // 12/26 — 여는 괄호가 줄 끝에 홀로 남은 곳(사파리 26.4는 keep-all 글에서 「(」 바로 뒤에서 줄을 바꾼다). 다음 글자가 다른 줄이면 센다
  const ts = [], w2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const hidden = (e) => { const r = e.getBoundingClientRect(); return r.width <= 1 && r.height <= 1; };   // 12/26 — 화면 읽기 전용 제목(첫 화면 h1, 1px로 잘라 둠)은 눈에 안 보이니 세지 않는다
  for (let t; (t = w2.nextNode());) if (t.parentElement?.getClientRects().length && !/SCRIPT|STYLE/.test(t.parentElement.tagName) && !hidden(t.parentElement)) ts.push(t);
  const top = (t, i) => { const g = document.createRange(); g.setStart(t, i); g.setEnd(t, i + 1); const r = [...g.getClientRects()].filter((x) => x.width > 0); return r.length ? r[0].top : null; };
  ts.forEach((t, k) => { for (const m of t.data.matchAll(/[(\[【「『〈《]/g)) {
    let n = t, j = m.index + 1; while (n && (j >= n.data.length || !n.data[j].trim())) { if (j < n.data.length) { j++; continue; } n = ts[ts.indexOf(n) + 1]; j = 0; if (n && n.parentElement.closest('li,p,h1,h2,h3,b,a,dd,blockquote') !== t.parentElement.closest('li,p,h1,h2,h3,b,a,dd,blockquote')) n = null; }
    if (!n) continue;
    const a = top(t, m.index), c = top(n, j);
    if (a != null && c != null && c - a > 5) out.push(`괄호 ${t.data.slice(Math.max(0, m.index - 8), m.index + 1)}⏎${n.data.slice(j, j + 6)} <${t.parentElement.closest('section,aside,ul,details,main,dialog')?.className || t.parentElement.tagName}>`);
  } });
  // 12/26 — 괄호 안쪽 띄어쓰기( 낱말 … 낱말 )에서 닫는 괄호가 줄 첫머리에 홀로 남은 곳. 앞 글자(띄어쓰기 건너)와 다른 줄이면 센다
  ts.forEach((t, k) => { for (const m of t.data.matchAll(/[)\]】」』〉》]/g)) {
    let n = t, j = m.index - 1; while (n && (j < 0 || !n.data[j].trim())) { if (j >= 0) { j--; continue; } n = ts[ts.indexOf(n) - 1]; j = n ? n.data.length - 1 : -1; if (n && n.parentElement.closest('li,p,h1,h2,h3,b,a,dd,blockquote') !== t.parentElement.closest('li,p,h1,h2,h3,b,a,dd,blockquote')) n = null; }
    if (!n) continue;
    const a = top(n, j), c = top(t, m.index);
    if (a != null && c != null && c - a > 5) out.push(`닫는 ${n.data.slice(Math.max(0, j - 7), j + 1)}⏎${t.data.slice(m.index, m.index + 3)} <${t.parentElement.closest('section,aside,ul,details,main,dialog')?.className || t.parentElement.tagName}>`);
  } });
  // 12/26 — 한글 낱말 가운데서 갈린 곳(앞뒤 글자가 모두 한글인데 다른 줄). 괄호를 묶어 줄바꿈 자리가 사라지면 사파리가 낱말을 자른다. <wbr>(긴 이름 이음매) 자리에서 바뀐 것은 일부러 준 자리라 세지 않는다
  const H = /[가-힣]/, blk = (e) => { while (e && getComputedStyle(e).display === 'inline') e = e.parentElement; return e; };   // 글로 이어진 칸(nobr·b 안)끼리만 견준다
  ts.forEach((t, k) => {
    const g = document.createRange(); g.selectNodeContents(t);
    const tops = new Set([...g.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top)));
    if (tops.size > 1) for (let i = 0; i + 1 < t.data.length; i++) if (H.test(t.data[i]) && H.test(t.data[i + 1])) { const a = top(t, i), c = top(t, i + 1); if (a != null && c != null && c - a > 5) out.push(`낱말 ${t.data.slice(Math.max(0, i - 6), i + 1)}⏎${t.data.slice(i + 1, i + 5)}`); }
    const n = ts[k + 1];
    if (n && t.nextSibling?.nodeName !== 'WBR' && t.data.length && n.data.length && H.test(t.data.at(-1)) && H.test(n.data[0]) && blk(n.parentElement) === blk(t.parentElement)) { const a = top(t, t.data.length - 1), c = top(n, 0); if (a != null && c != null && c - a > 5) out.push(`낱말 ${t.data.slice(-6)}⏎${n.data.slice(0, 4)} (칸 경계)`); }
  });
  // 12/27 — 마침표·쉼표가 줄 첫머리에 홀로 떨어진 곳. 전에는 덩어리 칸(.nb,nobr) 바로 뒤만 봐서 「(기술분야)⏎,」처럼 묶음이 없는 글을 놓쳤다. 띄어쓰기 없이 앞 글자에 붙은 마침표·쉼표를 모두 센다
  const flow = (e) => { while (e && getComputedStyle(e).display.startsWith('inline')) e = e.parentElement; return e; };
  ts.forEach((t, k) => { for (const m of t.data.matchAll(/[.,]/g)) {
    let n = t, j = m.index - 1; if (j < 0) { n = ts[k - 1]; j = n ? n.data.length - 1 : -1; if (!n || flow(n.parentElement) !== flow(t.parentElement)) continue; }
    if (j < 0 || !n.data[j].trim()) continue;
    const a = top(n, j), c = top(t, m.index);
    if (a != null && c != null && c - a > 5) out.push(`마침 ${n.data.slice(Math.max(0, j - 9), j + 1)}⏎${t.data.slice(m.index, m.index + 4)} <${t.parentElement.closest('section,aside,ul,details,main,dialog')?.className || t.parentElement.tagName}>`);
  } });
  if (document.documentElement.scrollWidth > innerWidth) out.push('밀림');
  return out;
};
async function worker() {
  const ctx = await b.newContext({ viewport: { width: W, height: 640 }, deviceScaleFactor: 2, hasTouch: W < 768, colorScheme: process.env.THEME ?? 'light' });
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
const sum = `${process.env.ENGINE ?? 'webkit'} ${ver} · 폭 ${W} ${process.env.THEME ?? 'light'} · 쪽 ${Object.keys(res).length}/${paths.length} · 걸린 쪽 ${hit.length} (괄호 ${by('괄호')}, 닫는 ${by('닫는')}, 낱말 ${by('낱말')}, 시각 ${by('시각')}, 날짜 ${by('날짜')}, 수 ${by('수')}, 마침 ${by('마침')}, 밀림 ${by('밀림')}) · 못 잼 ${fail.length}`;
console.log(sum); if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ sum, base, res, fail }, null, 1));
server?.close(); process.exit(hit.length || fail.length ? 1 : 0);
