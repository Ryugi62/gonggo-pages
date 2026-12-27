// §94 곧 열릴 쪽 새로 들어오기와 뒤로 오기, 곧 열릴 자료가 늦을 때의 찾기, 곧 열림 줄 사이, 펼친 줄에 마우스를 올린 모습
// 사용: node scripts/soon-back-e2e.mjs [주소] — 주소가 없으면 dist를 띄움(DIST=<폴더>). ENGINE=chromium|webkit, WIDTH=390|1280, THEME=light|dark, SHOTS=<폴더>
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW);
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const DIST = process.env.DIST ?? 'dist';
let base = process.argv.slice(2).find((a) => a.startsWith('http'))?.replace(/\/$/, ''), server;
if (!base) {
  server = createServer((q, r) => {
    let f = join(DIST, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
}
const ENGINE = process.env.ENGINE ?? 'chromium', THEME = process.env.THEME ?? 'light', SHOTS = process.env.SHOTS, w = Number(process.env.WIDTH ?? 390), phone = w < 800;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = encodeURIComponent;
let good = 0, bad = 0;
const ok = (name, pass, got) => { pass ? good++ : bad++; console.log(`${pass ? '맞음' : '틀림'} ${w} ${name} — ${JSON.stringify(got)}`); };
const b = await pw[ENGINE].launch();
const open = async (touch = phone) => {
  const ctx = await b.newContext({ viewport: { width: w, height: phone ? 844 : 900 }, deviceScaleFactor: 2, hasTouch: touch, colorScheme: THEME });
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch { /* 사파리 엔진 */ } });
  return { ctx, p };
};
const shot = async (p, name, clip) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${THEME}-${name}.png`, clip }); };
const settle = async (p) => { await p.waitForFunction(() => document.getElementById('up-main')?.dataset.ready === '1', null, { timeout: 15000 }); await wait(300); };
const look = (p) => p.evaluate(() => ({ y: Math.round(scrollY), open: document.querySelectorAll('#up-list .up-more').length, chip: document.querySelector('#up-months a.on')?.dataset.key, pick: document.querySelector('#listing-preview h2')?.textContent ?? '' }));

{ // 1. 새로 들어오면 맨 위, 뒤로와 새로고침은 그대로
  const { ctx, p } = await open();
  await p.goto(`${base}/`); await p.click('.home-quick a[href="/soon/"]'); await p.waitForURL('**/soon/'); await settle(p);
  const top = await look(p); ok('첫 화면 칩 → 맨 위', top.y === 0 && !top.open && top.chip === '2027-01', top);
  await p.click('#up-months a[data-key="2027-03"]'); await wait(900);
  await p.evaluate(() => { const r = [...document.querySelectorAll('#up-list button.row')].find((x) => x.getBoundingClientRect().top > 160); r.click(); }); await wait(300);
  const at = await look(p); ok('3월에서 줄을 고름', at.y > 3000 && (!phone || at.open === 1), at);
  await p.reload(); await settle(p); const re = await look(p); ok('새로고침해도 자리와 고른 줄 그대로', Math.abs(re.y - at.y) < 4 && re.open === at.open && re.pick === at.pick, re);
  for (const [name, from, sel] of [['첫 화면 넷째 칩', '/', '.home-quick a[href="/soon/"]'], ['지원사업 곧 열림 줄', '/find/?c=support', '#up-sup']]) {
    await p.goto(base + from); await p.waitForSelector('#list-wrap:not([aria-busy])'); await p.waitForSelector(sel); await wait(200);
    await p.click(sel); await p.waitForURL('**/soon/'); await settle(p);
    const v = await look(p); ok(`${name}로 새로 들어오면 맨 위, 접힌 채`, v.y === 0 && !v.open && v.chip === '2027-01' && v.pick === top.pick, v);
    await shot(p, `새로들어옴-${from === '/' ? '칩' : '줄'}`);
    await p.goBack(); await p.goBack(); await settle(p);
    const back = await look(p); ok(`${name} 뒤 뒤로 두 번 → 보던 3월 자리와 고른 줄`, Math.abs(back.y - at.y) < 4 && back.open === at.open && back.pick === at.pick, back);
  }
  await ctx.close();
}
// 2. 곧 열릴 자료가 막히거나 늦을 때 찾은 말
for (const [name, late] of [['막힘', 12000], ['1.5초 늦음', 1500]]) {
  const { ctx, p } = await open(); let sent = 0;
  await p.route('**/start/pool.json', async (r) => { await wait(300); sent = Date.now(); await r.continue(); });
  await p.route('**/soon/soon.json', async (r) => { await wait(late); await r.continue().catch(() => {}); });
  await p.goto(`${base}/find/?q=${q('모두의 창업')}`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#list-wrap:not(.sk) [data-mark]', { timeout: 11000 }).catch(() => {});
  const ms = Date.now() - sent; ok(`곧 열릴 자료 ${name}: 목록이 자료 온 뒤 1.2초 안에 보임`, ms < 1200, ms);
  if (late < 5000) { await p.waitForSelector('#up-find:not([hidden])', { timeout: 5000 }); ok('늦게 온 곧 열림 줄도 나옴', /2건/.test(await p.textContent('#up-find')), await p.textContent('#up-find')); } else await wait(700);
  await wait(400);
  if (ENGINE === 'chromium') { const c = await p.evaluate(() => Math.round(window.__cls * 1e4) / 1e4); ok(`곧 열릴 자료 ${name}: 밀림 0.1 아래`, c < 0.1, c); }
  await shot(p, `자료-${late}`); await ctx.close();
}
{ // 2-1. 내려 보는 중에 늦게 오면 보던 줄이 안 움직인다
  const { ctx, p } = await open();
  await p.route('**/soon/soon.json', async (r) => { await wait(2500); await r.continue().catch(() => {}); });
  await p.goto(`${base}/find/?q=${q('창업')}`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#list-wrap:not(.sk) [data-mark]');
  await p.evaluate(() => scrollTo(0, 900)); await wait(200);
  const pos = () => p.evaluate(() => Math.round(document.querySelectorAll('#list-wrap li')[8].getBoundingClientRect().top));
  const a = await pos(); await wait(2800); const z = await pos(); ok('내려 보는 중 늦게 와도 보던 줄 그대로', a === z, [a, z]); await ctx.close();
}
{ // 3. 곧 열림 줄 둘 사이 4, 곧 마감 줄과 사이도 4
  const { ctx, p } = await open(); await p.goto(`${base}/find/?c=support&q=${q('창업')}`); await p.waitForSelector('#up-find:not([hidden])'); await wait(200);
  const gap = await p.evaluate(() => Math.round(document.getElementById('up-find').getBoundingClientRect().top - document.getElementById('up-sup').getBoundingClientRect().bottom)); ok('곧 열림 줄 둘 사이 4', gap === 4, gap); await shot(p, '두줄');
  await ctx.close();
}
if (phone) { // 4. 좁은 창에서 마우스를 올린 채 펼치면 올림 바탕이 요약 글자를 안 덮는다
  const { ctx, p } = await open(false); await p.goto(`${base}/soon/`); await settle(p); const row = p.locator('#up-list button.row').first(); await row.scrollIntoViewIfNeeded(); await row.click(); await wait(400);
  const g = await row.evaluate((e) => { const s = getComputedStyle(e), cut = /^inset\(.* 0px(?: -?[\d.]+px)?\)$/.test(s.clipPath), rg = document.createRange(); rg.selectNodeContents(e.parentElement.querySelector('.up-more > p')); const r = e.getBoundingClientRect(); return { hover: e.matches(':hover'), clip: s.clipPath, paintBottom: r.bottom + (cut ? 0 : parseFloat(s.outlineWidth) || 0), text: rg.getBoundingClientRect().top, x: r.left, bottom: r.bottom }; });
  ok('올림 바탕이 요약 첫 줄에 안 닿음', g.hover && g.paintBottom <= g.text, g);
  await shot(p, '올림', { x: 0, y: Math.max(0, g.bottom - 110), width: w, height: 170 }); await ctx.close();
}
await b.close(); server?.close();
console.log(`${ENGINE} ${w} ${THEME}: 맞음 ${good} 틀림 ${bad}`); process.exit(bad ? 1 : 0);
