// #1186 — 추천 자료 밖 부문 공고(YG 9e030444)를 상세에서 저장하고 1월 4일 13시에 저장 목록을 연다. 바란 것: 대전·광주 1월 11일. 사파리 엔진과 크롬, 390·375·320. node scripts/saved-tracks-e2e.mjs [사진폴더] [주소]
// SPEC §71 눌러 보기 — 부문 이름이 붙은 목록·상세·찾기·저장·준비 정보 줄, 대회 없는 PC 준비 화면, 한도 글 정렬, 복사 알림 자리.
// 사용: node scripts/track-shape-e2e.mjs [그림 폴더] [주소] — 주소가 없으면 dist를 띄운다. 초안 서버는 대역, 밖으로 보내는 요청은 막는다.
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium, webkit } from 'playwright-core';
const OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let base = process.argv[3]?.replace(/\/$/, ''), server;
if (!base) {
  server = createServer((q, r) => {
    let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname));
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
const wk = wkDir ? await webkit.launch({ executablePath: join(P, wkDir, 'pw_run.sh') }).catch(() => null) : null;

// 날짜는 12/23 아침으로 묶고, 넘기는 것은 1/9
const YG = '2027-yg-audition-tour-9e030444';
let n = 0, bad = 0;
for (const [bn, br] of [['사파리', wk], ['크롬', cr]]) for (const w of [390, 375, 320]) for (const [at, want] of [['2027-01-03T10:00', /대구·부산 (2027년 )?1월 4일\(월\) 12:00, 대전·광주 1월 11일\(월\) 외 1개 마감/], ['2027-01-04T13:00', /대전·광주 (2027년 )?1월 11일\(월\) 12:00, 서울 1월 18일\(월\) 마감/]]) {
  if (!br) { bad++; console.log('안 됨', bn, '못 띄움'); continue; }
  const c = await br.newContext({ viewport: { width: w, height: 800 }, isMobile: bn === '크롬', hasTouch: true }), p = await c.newPage(); p.setDefaultTimeout(12000);
  await p.clock.setFixedTime(new Date(`${at}:00+09:00`));
  await p.route('**/*', (r) => (r.request().url().startsWith(base) && !r.request().url().includes('/intent/') ? r.continue() : r.abort()));
  await p.goto(`${base}/g/${YG}/`); await p.tap?.('#save-btn').catch(() => p.click('#save-btn')); await p.click('#save-btn').catch(() => {});
  // 누름이 두 번 들어가 풀렸으면 다시 켠다
  if (!(await p.evaluate((s) => JSON.parse(localStorage.getItem('gk_saved') || '[]').includes(s), YG))) await p.click('#save-btn');
  await p.goto(`${base}/me/`);
  const row = await p.locator(`#saved-list a.row[href^="/g/${YG}/"]`).first().textContent().catch(() => '');
  const t = row.replace(/\u2060/g, '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
  const wrap = await p.evaluate((s) => { const m = document.querySelector(`#saved-list a.row[href^="/g/${s}/"] .rt > span`); if (!m) return -1; const lh = parseFloat(getComputedStyle(m).lineHeight) || 20; return Math.round(m.getBoundingClientRect().height / lh); }, YG);
  n++; if (!want.test(t)) { bad++; console.log('안 됨', bn, w, at, JSON.stringify(t)); }
  if (OUT) await p.screenshot({ path: join(OUT, `${bn}-${w}-${at.slice(5, 10)}-${at.slice(11, 13)}.png`) });
  console.log(bn, w, at, '줄 수', wrap, t.slice(0, 80));
  await c.close();
}
console.log(`저장 목록 부문 ${n}번, 안 됨 ${bad}`); await cr.close(); await wk?.close(); server?.close(); process.exit(bad ? 1 : 0);
