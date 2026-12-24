// SPEC §71 AC-71-6·7 눌러 보기 — 마감 시각이 지난 그날 다음 부문만 나오는지, 마감 날짜가 두 줄로 갈라지지 않는지.
// 사용: node scripts/date-keep-e2e.mjs [주소] — 주소가 없으면 dist를 띄운다. 방문 기록과 밖으로 보내는 요청은 막는다.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let base = process.argv[2]?.replace(/\/$/, ''), server;
if (!base) {
  server = createServer((q, r) => {
    let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
}
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), e = readdirSync(P).filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const b = await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') });
const L = new Map(JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.map((l) => [l.url, l]));
const pool = new Set(JSON.parse(await (await fetch(`${base}/start/pool.json`)).text()).map?.((r) => String(r[0])) ?? []);
const all = readFileSync('data/deadline-tracks.jsonl', 'utf8').trim().split('\n').map((s) => JSON.parse(s)).map((r) => ({ ...r, l: L.get(r.url) })).filter((r) => r.l);
const timed = all.filter((r) => r.tracks[0].time && r.tracks[0].time < '23:00' && (!pool.size || pool.has(r.l.slug)));
let n = 0, bad = 0; const ok = (w, c, more = '') => { n++; if (!c) { bad++; console.log('안 됨', w, more); } };
async function open(w) {
  const c = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: w < 900, hasTouch: w < 900 }), p = await c.newPage(); p.setDefaultTimeout(12000);
  await p.route('**/*', (r) => (r.request().method() === 'GET' && r.request().url().startsWith(base) && !/\/intent\/|\/api\//.test(r.request().url()) ? r.continue() : r.abort()));
  return [c, p];
}
const clean = (s) => s?.replace(/\u2060/g, '').replace(/\s+/g, ' ') ?? null;
const split = () => {   // 화면에 보이는 마감 날짜(월~요일) 가운데 두 줄에 걸친 것
  const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t, seen = 0;
  while ((t = w.nextNode())) {
    if (!t.parentElement?.getClientRects().length) continue;
    for (const m of t.data.matchAll(/\d+월\s\d+일\u2060?\([일월화수목금토]\)/g)) {
      const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); seen++;
      const y = [...r.getClientRects()].filter((x) => x.width > 0).map((x) => x.top); if (Math.max(...y) - Math.min(...y) > 5) out.push(m[0]);
    }
  }
  return { seen, out, wide: document.documentElement.scrollWidth > innerWidth };
};
const jobs = timed.map((r) => async () => {
  const [c, p] = await open(390), t = r.tracks[0], s = r.l.slug, hm = `${String(+t.time.slice(0, 2) + 1).padStart(2, '0')}:00`;
  await p.clock.setFixedTime(new Date(`${t.deadline}T${hm}:00+09:00`));
  const row = async (tag) => { const q = p.locator(`a.row[href^="/g/${s}/"]`).first(); await q.waitFor({ state: 'attached' }); const x = clean(await q.textContent()); ok(`${tag} ${s} ${t.deadline} ${hm}`, x.includes(`${r.tracks[1].label} `) && !x.includes(`${t.label} `), x); };
  await p.goto(`${base}/find/?q=${encodeURIComponent(r.l.name.slice(0, 14))}`); await row('찾기');
  await p.evaluate((x) => localStorage.setItem('gk_saved', JSON.stringify([x])), s); await p.goto(`${base}/me/`); await row('저장 목록');
  await p.goto(`${base}/start/review/`); await p.waitForTimeout(900);
  const v = clean(await p.locator('a.row', { hasText: r.tracks[1].label }).first().textContent().catch(() => null)); ok(`후기 고르기 ${s}`, !!v && !v.includes(`${t.label} `), v);
  await c.close();
});
const places = ['/', '/c/contest/', '/c/scholarship/', '/find/?q=' + encodeURIComponent('올림피아드'), '/find/', '/me/', '/start/review/', '/week/', ...all.slice(0, 40).map((r) => `/g/${r.l.slug}/`)];
for (const w of [390, 360, 320, 1280]) for (const u of places) jobs.push(async () => {
  const [c, p] = await open(w); await p.clock.setFixedTime(new Date('2026-12-23T19:30:00+09:00'));
  if (u === '/me/') await p.addInitScript((x) => localStorage.setItem('gk_saved', JSON.stringify(x)), all.map((r) => r.l.slug));
  const res = await p.goto(base + u); if (res.status() !== 200) { await c.close(); return; }
  await p.waitForTimeout(700); const x = await p.evaluate(split); ok(`줄바꿈 ${w} ${decodeURIComponent(u)} (${x.seen}개)`, !x.out.length && !x.wide, `${x.out.length}개 ${x.out.slice(0, 3)} 밀림 ${x.wide}`);
  if (process.env.SHOW) console.log(w, decodeURIComponent(u), x.seen);
  await c.close();
});
let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < jobs.length) { const j = jobs[i++]; await j().catch((x) => ok('끝까지', false, x.message.split('\n').slice(0, 3).join(' '))); } }));
await b.close(); server?.close();
console.log(`시각 부문 공고 ${timed.length} · 확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
