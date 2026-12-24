// SPEC §75 눌러 보기 — 사용: node scripts/teamless-e2e.mjs [그림 폴더] [주소]. 팀이 필요 없는 공고의 할 일 줄과 첫 화면 미리보기.
// 주소가 없으면 dist를 띄운다. 쓰기 요청과 기록(/intent/)은 막아 실제 주소에서 돌려도 숫자가 늘지 않는다. 공고가 마감되면 그 줄은 건너뛰고 적는다.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd(), OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const { chromium, webkit } = createRequire(R + '/package.json')('playwright-core');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let base = process.argv[3], server;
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
const wk = wkDir ? await webkit.launch({ executablePath: join(P, wkDir, 'pw_run.sh') }).catch(() => null) : null;
if (!wk) console.log('사파리 엔진 못 띄움');

const TEAM = '이 공고 팀원 찾기', CAND = '이 공고 후보 보기', REVIEW = '요건 검토', READ = '심사에서 보는 4가지 먼저 보기', RESUME = '내 초안 이어 쓰기';
// [이름, 주소, 나와야 하는 줄 | null(팀원 찾기가 있기만 하면 됨), PC 상자 높이(정한 모양, 횟수 안내 44를 뺀 값)]
const CASES = [['개인만', '2027-44daca5c', [REVIEW, READ], 323], ['서류지원', '2026-6ab16c2a', [REVIEW], 222], ['서류지원-태교', '1-mom-dd4755c8', [REVIEW], 222], ['서류지원-난임', 'g-879b3247', [REVIEW], 222], ['장학-글없음', '2026-ai-be167260', [REVIEW], 222], ['장학-글있음', '2027-2-ddf6ffe8', [], 150], ['오디션', '2026-b94c5e89', [], 150],
  ['그대로-사진영상', 'g-634c294e', null], ['그대로-팀오디션', '2026-b588779a', null], ['그대로-창업오디션', '3-00d2d819', null], ['그대로-단체오디션', 'g-39ea3210', null], ['그대로-듀엣오디션', 'sine-wave-0ab8e538', null], ['그대로-밴드오디션', 'g-eab3935e', null]];
let n = 0, bad = 0;
const phone = (w, h) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), pc = (w) => ({ viewport: { width: w, height: 800 } });
const look = () => {
  const see = (q) => { const x = document.querySelector(q); return x && x.getClientRects().length ? x.getBoundingClientRect() : null; };
  const list = document.querySelector('.acts'), rel = see('#rel-h');
  let prev = list?.previousElementSibling; while (prev && !prev.getClientRects().length) prev = prev.previousElementSibling;
  return { rows: [...document.querySelectorAll('#acts-rows .row')].filter((x) => x.getClientRects().length).map((x) => x.querySelector('b').textContent), title: !!see('#acts-h'), closed: !document.querySelector('.cta-bar a.cta').getAttribute('href').startsWith('/start/frame/'),
    box: Math.round(list.getBoundingClientRect().height) - (see('#cta-note') ? 44 : 0), gap: rel && prev ? Math.round(rel.top - prev.getBoundingClientRect().bottom) : null, side: document.documentElement.scrollWidth - innerWidth, save: !!see('#save-btn') };
};
async function run([nm, opt, colorScheme, br]) {
  const W = opt.viewport.width, wide = W >= 900;
  const ok = (w, c, more = '') => { n++; if (!c) { bad++; console.log('안 됨', nm, colorScheme, w, JSON.stringify(more)); } };
  const fresh = async () => {
    const c = await br.newContext({ ...opt, colorScheme, locale: 'ko-KR' }), p = await c.newPage(); p.setDefaultTimeout(10000);
    p.on('pageerror', (x) => ok('스크립트 오류', false, x.message));
    await c.route('**/*', (r) => { const q = r.request(), u = q.url(); return u.includes('/intent/') ? r.fulfill({ status: 204 }) : u.includes('/api/team/') ? r.fulfill({ json: { fallback: 'frame', reason: 'not_made' } }) : q.method() === 'GET' && (u.startsWith(base) || u.includes('static.toss.im')) ? r.continue() : r.abort(); });
    return [c, p];
  };
  const shot = async (p, k) => { if (!OUT) return; if (!wide) await p.evaluate(() => scrollTo({ top: document.querySelector('#rel-h').getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: 'instant' })); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${nm}-${colorScheme}-${k}.png` }); };
  const [c, p] = await fresh();
  for (const [k, slug, want, high] of CASES) {
    await p.goto(`${base}/g/${slug}/`); await p.waitForTimeout(400);
    const v = await p.evaluate(look);
    if (v.closed) { console.log('건너뜀(마감)', k); continue; }
    if (!want) { ok(`${k} 팀원 찾기 있음`, v.rows.includes(TEAM) && v.title, v); continue; }
    ok(`${k} 줄`, JSON.stringify(v.rows) === JSON.stringify(want), v); ok(`${k} 옆 밀림 없음`, v.side <= 0, v); ok(`${k} 제목은 줄이 있을 때만`, v.title === want.length > 0, v);
    if (wide) ok(`${k} 상자 높이 ${high}`, Math.abs(v.box - high) <= 2, v); else if (!want.length) ok(`${k} 앞 칸에서 비슷한 대회까지 32`, v.gap === 32, v);
    await shot(p, k);
    if (want.includes(REVIEW)) { await p.locator('#acts-rows .row', { hasText: REVIEW }).click(); await p.waitForURL(/\/start\/draft\/\?g=/); ok(`${k} 요건 검토 열림`, true); await p.goBack(); }
    if (want.length) continue;
    // 쓰던 초안이 있으면 한 줄, 지우면 다시 0줄
    const key = `gk_draft:${slug}`, doc = JSON.stringify({ v: 1, slug, idea: '눌러 보기 초안', sections: [{ heading: '활동', body: '내용' }], updatedAt: '2026-12-24T00:00:00Z' });   // core draftDocOf 꼴
    await p.evaluate(([key, doc]) => localStorage.setItem(key, doc), [key, doc]);
    await p.reload(); await p.waitForTimeout(400);
    const w = await p.evaluate(look); ok(`${k} 쓰던 초안 한 줄`, w.rows.length === 1 && w.rows[0] === RESUME && w.title, w);
    if (wide) ok(`${k} 쓰던 초안 상자 높이`, Math.abs(w.box - (high + 73)) <= 2, w);
    await shot(p, `${k}-쓰던초안`);
    await p.locator('#acts-rows .row').click(); await p.waitForURL(/\/start\/draft\/\?g=/); ok(`${k} 이어 쓰기 열림`, true);
    // 만든 뒤 마감되면 쓰던 초안이 있어도 펼치지 않는다
    const [c2, q] = await fresh(); await q.clock.setFixedTime(new Date('2028-01-01T03:00:00Z')); await q.addInitScript(([key, doc]) => localStorage.setItem(key, doc), [key, doc]);
    await q.goto(`${base}/g/${slug}/`); await q.waitForTimeout(400); const x = await q.evaluate(look);
    if (x.closed) ok(`${k} 마감 뒤에는 숨김`, !x.rows.length && !x.title && !x.save, x); else console.log('상시라 마감 없음', k);
    await c2.close(); await p.evaluate(([key]) => localStorage.removeItem(key), [key]);
  }
  if (W >= 1280) {
    await p.goto(`${base}/`); await p.waitForSelector('[data-peek]');
    const pick = async (q, no) => { await p.fill('#q', q); await p.waitForTimeout(700); const b = p.locator(`[data-peek="${no}"]`); if (!await b.count()) return null; await b.first().click(); await p.waitForTimeout(500); return p.locator('#listing-preview a').allTextContents(); };
    for (const [q, slug, team] of [['오펜', '2027-44daca5c', false], ['청소년 AI', '2026-ai-be167260', false], ['어구는', 'g-634c294e', true]]) {
      const got = await pick(q, slug); ok(`미리보기 ${q}`, got && got.includes('팀원 찾기') === team && got.length === (team ? 3 : 2), got);
      if (OUT) await p.screenshot({ path: `${OUT}/${nm}-${colorScheme}-미리보기-${team ? '그대로' : '뺌'}.png` });
    }
  }
  await c.close();
}
const jobs = [];
for (const s of ['light', 'dark']) jobs.push(['폰390', phone(390, 844), s, cr], ['폰320', phone(320, 568), s, cr], ['PC1280', pc(1280), s, cr], ['PC900', pc(900), s, cr]);
if (wk) jobs.push(['사파리390', phone(390, 844), 'light', wk], ['사파리1280', pc(1280), 'dark', wk]);
const done = await Promise.allSettled(jobs.map(run));
done.forEach((x, i) => { if (x.status === 'rejected') { bad++; console.log('멈춤', jobs[i][0], jobs[i][2], String(x.reason).slice(0, 400)); } });
console.log(`확인 ${n}번 · 안 됨 ${bad}`);
await cr.close(); await wk?.close(); server?.close(); process.exit(bad ? 1 : 0);
