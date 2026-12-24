// SPEC §78 눌러 보기 — 사용: node scripts/cal-place-e2e.mjs [그림 폴더] [주소]. PC 캘린더 창 자리, 바깥 누름, 닫은 뒤 테두리, 초안이 있는 준비 상자의 복사 실패 알림.
// 주소가 없으면 dist를 띄운다. 기록(/intent/)은 막고 초안 서버는 대역이라 실제 주소에서 돌려도 숫자가 늘지 않는다.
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
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), dirs = readdirSync(P), last = (s) => dirs.filter((x) => x.startsWith(s)).sort().at(-1);
const e = last('chromium_headless_shell-'), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const cr = await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') }), wk = await webkit.launch({ executablePath: join(P, last('webkit-'), 'pw_run.sh') });

const KOAI = 'koai-2027-0526024d', G = 'g-84fd5de3', near = (a, b, x = 1) => Math.abs(a - b) <= x;
let n = 0, bad = 0;
async function page(br, w, h, colorScheme, tag, more = {}) {
  const c = await br.newContext({ viewport: { width: w, height: h }, colorScheme, locale: 'ko-KR', ...more }), p = await c.newPage(); p.setDefaultTimeout(12000);
  const ok = (what, v, m = '') => { n++; if (!v) { bad++; console.log('안 됨', tag, what, JSON.stringify(m)); } };
  p.on('pageerror', (x) => ok('오류', false, x.message));
  const box = (s) => p.evaluate((q) => { const x = document.querySelector(q); if (!x?.getClientRects().length) return null; const r = x.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, text: x.innerText.trim() }; }, s);
  const shot = (t) => OUT && p.screenshot({ path: `${OUT}/${tag.replace(/[ @]/g, '-')}-${t}.png` });
  return { c, p, ok, box, shot };
}
async function calendar([en, br, cs, w, h, y]) {
  const { c, p, ok, box, shot } = await page(br, w, h, cs, `${en}${w}x${h}@${y} ${cs}`);
  try {
    await p.route('**/*', (r) => (r.request().method() === 'GET' && !r.request().url().includes('/intent/') ? r.continue() : r.abort()));
    await p.goto(`${base}/g/${KOAI}/`); await p.waitForTimeout(400);
    if (y < 0) await p.evaluate(() => { document.body.style.paddingTop = '420px'; }); else await p.evaluate((v) => scrollTo(0, v), y);
    await p.waitForTimeout(100);
    const settle = async () => { await p.waitForTimeout(150); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); };   // 굴림과 크기 알림은 다음 그림 때 온다
    const isOpen = () => p.evaluate(() => !!document.querySelector('.cal-pick')?.open), top = () => p.evaluate(() => scrollY);
    const ring = () => p.evaluate(() => { const s = getComputedStyle(document.querySelector('#cal-add'), '::after'); return s.content !== 'none' && s.outlineStyle === 'solid'; });
    const back = () => p.evaluate(() => document.activeElement?.id === 'cal-add' && getComputedStyle(document.activeElement).outlineStyle === 'none');
    const b = await box('#cal-add'), y0 = await top(); await p.mouse.click(b.l + 40, b.t + 22); await p.waitForTimeout(250);
    const s = await box('.cal-pick'); ok('화면이 안 움직임', await top() === y0, [y0, await top()]);
    const below = b.b + 4 + s.h + 16 <= h;
    ok('자리', below ? near(s.l, b.l) && near(s.t, b.b + 4) : near(s.l, b.r + 16) && near(s.b, h - 16), [b, s]);
    ok('창 안', s.t >= 15.5 && s.b <= h - 15.5 && s.r <= w - 16 && near(s.w, 320), s);
    if (h === 260) { ok('안쪽을 굴림', near(s.t, 16) && near(s.b, h - 16), s); await p.mouse.move(s.l + 100, s.t + 100); await p.mouse.wheel(0, 300); await p.waitForTimeout(250); ok('뒤 화면은 그대로', await top() === y0); }
    const f = await box('[data-cal=file]'); ok('두 줄 다 보임', f.b <= s.b && f.t >= s.t, [f, s]); await shot('창');
    // 화면 끝 15는 스크롤 막대라 누르지 않는다(사파리는 막대를 누르면 click이 없고 화면이 굴러간다). 안에서 눌러 밖에서 떼면 그대로, 밖에서 누르고 떼면 닫힘
    await p.mouse.move(s.l + 60, s.t + 8); await p.mouse.down(); await p.mouse.move(w - 40, h - 10); await p.mouse.up(); await p.waitForTimeout(80); ok('안에서 눌러 밖에서 뗌', await isOpen());
    await p.mouse.click(w - 40, h - 10); await p.waitForTimeout(100); ok('바깥 한 번에 닫힘', !(await isOpen()) && p.url().includes(KOAI));
    ok('마우스로 닫으면 테두리 없음', !(await ring()) && await back()); await shot('마우스닫음');
    await p.keyboard.press('Shift'); ok('키를 누르면 테두리', await ring());
    await p.keyboard.press('Enter'); await p.waitForTimeout(150); ok('Enter로 열림', await isOpen()); await p.keyboard.press('Escape'); await p.waitForTimeout(80);
    ok('키보드로 닫으면 테두리', !(await isOpen()) && await ring() && await back()); await shot('키보드닫음');
    // 연 채로 창 크기를 바꾸고 굴림
    await p.mouse.click(b.l + 40, b.t + 22); await p.waitForTimeout(150); await p.setViewportSize({ width: w, height: 420 }); await settle();
    const b2 = await box('#cal-add');
    if (await isOpen()) { const s2 = await box('.cal-pick'); ok('줄여도 창 안', s2.t >= 15.5 && s2.b <= 404.5 && (s2.l >= b2.r || s2.t >= b2.b), [b2, s2]); }
    else ok('단추가 안 보일 때만 닫힘', b2.t >= 420, b2);
    await p.setViewportSize({ width: w, height: h }); await settle(); if (!(await isOpen())) { await p.evaluate(() => document.querySelector('#cal-add').click()); await p.waitForTimeout(150); }
    await p.evaluate(() => { document.querySelector('.cal-pick').close(); document.querySelector('#cal-add').click(); }); await p.waitForTimeout(100);   // 닫자마자 다시 열기
    ok('바로 다시 열어도 열림 표시', await p.evaluate(() => document.querySelector('#cal-add').getAttribute('aria-expanded') === 'true' && document.querySelector('.cal-pick').contains(document.activeElement)));
    await p.evaluate(() => scrollBy(0, 30)); await settle(); const b3 = await box('#cal-add'), s3 = await box('.cal-pick');
    ok('굴리면 따라감', s3 && (b3.b + 4 + s3.h + 16 <= h ? near(s3.t, b3.b + 4) : near(s3.b, h - 16)), [b3, s3]);
    await p.evaluate(() => scrollBy(0, 900)); await settle(); ok('단추가 안 보이면 닫힘', !(await isOpen())); ok('닫혀도 화면 자리 그대로', (await box('#cal-add')).b < 80);
  } catch (x) { ok('끝까지', false, x.message.split('\n').slice(0, 3)); await shot('멈춤'); }
  await c.close();
}
async function copyFail([en, br, cs, w, touch]) {
  const { c, p, ok, box, shot } = await page(br, w, 800, cs, `${en}${w}준비${touch ? '터치' : ''} ${cs}`, touch ? { hasTouch: true, isMobile: true } : {});
  try {
    const made = { ok: true, slug: G, preview: { heading: '창의성', text: '쓸 것', truncated: false }, headings: ['창의성', '실현가능성'], sections: ['창의성', '실현가능성'].map((heading) => ({ heading, body: '예시 문장: [내 경험]에서 겪은 일' })) };
    await p.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { if (!window.__free) throw new Error('막힘'); } } }); document.execCommand = () => false; });
    let state = made;
    await p.route('**/*', (r) => { const q = r.request(); return q.url().includes('/api/team/') ? r.fulfill({ json: state }) : q.method() === 'GET' && !q.url().includes('/intent/') ? r.continue() : r.abort(); });
    for (const [tag, btn, json] of [['초안있음', '#draft-cta', made], ['단추둘', '#copy-md', { fallback: 'frame', reason: 'not_made' }], ['다씀', '#copy-md', { fallback: 'frame', reason: 'addr_cap' }]]) {
      state = json; await p.goto(`${base}/start/frame/?g=${G}`); await p.waitForSelector(`${btn}:visible`); await p.waitForTimeout(250);
      if (tag === '다씀') { await p.click('#draft-make'); await p.waitForTimeout(500); }
      await p.click(btn); await p.waitForTimeout(120);
      const t = await box('#toast'), b = await box(btn), bar = await box('.frame-bar:not([hidden])');
      ok(`${tag} 실패 알림`, t?.text === `복사하지 못했어요. ${touch ? '길게 눌러' : '글을 끌어서'} 복사해 주세요` && near(t.h, 36) && near(t.t - b.b, 8) && near(t.w, b.w) && bar.b - t.b >= 7, [t, b, bar]);
      ok(`${tag} 글이 한 줄`, await p.evaluate(() => { const r = document.createRange(), x = document.getElementById('toast'); r.selectNodeContents(x); return r.getClientRects().length === 1 && x.scrollWidth <= x.clientWidth; })); await shot(`복사실패-${tag}`);
      await p.evaluate(() => { window.__free = true; }); await p.click(btn); await p.waitForTimeout(120); const g = await box('#toast'); ok(`${tag} 성공 알림은 같은 자리`, near(g.t, t.t) && near(g.h, 36) && g.text.endsWith('복사했어요'), g);
    }
  } catch (x) { ok('끝까지', false, x.message.split('\n').slice(0, 3)); await shot('멈춤'); }
  await c.close();
}
const jobs = [];
for (const [en, br] of [['크롬', cr], ['사파리', wk]]) for (const cs of ['light', 'dark']) {
  for (const v of [[1280, 800, 0], [900, 800, 0], [1280, 800, 120], [1280, 800, -1], [1280, 420, 0], [900, 420, 0], [1280, 420, 120], [900, 420, 120], [1280, 260, 200], [900, 260, 200]]) jobs.push(() => calendar([en, br, cs, ...v]));
  for (const w of [1280, 900]) jobs.push(() => copyFail([en, br, cs, w]));
}
jobs.push(() => copyFail(['사파리', wk, 'light', 1180, true]));
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); }));
await cr.close(); await wk.close(); server?.close();
console.log(`확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
