// §100 필터 단추 눌러 보기. 사용: [ENGINE=webkit] [SHOTS=폴더] node scripts/filter-count-e2e.mjs <주소>
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW);
const base = process.argv[2].replace(/\/$/, ''), ENGINE = process.env.ENGINE ?? 'chromium', SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const WAIT = '고른 조건으로 보기', DELAY = 3000;
const b = await pw[ENGINE].launch(); let bad = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) bad++; console.log(`${pass ? '맞음' : '틀림'} ${name} — ${JSON.stringify(got)}`); };
const btn = (p) => p.evaluate(() => { const a = document.getElementById('apply'), r = a.getBoundingClientRect(); return { t: a.textContent.trim(), off: a.hasAttribute('aria-disabled'), w: Math.round(r.width), h: Math.round(r.height), over: document.documentElement.scrollWidth - innerWidth }; });
const counted = (p) => p.waitForFunction((w) => document.getElementById('apply').textContent.trim() !== w, WAIT, { timeout: 15000 });
const findReady = (p) => p.waitForFunction(() => document.getElementById('find-loading')?.hidden && !document.getElementById('list-wrap').hasAttribute('aria-busy') && document.querySelector('#count')?.textContent, null, { timeout: 15000 });
const num = (s) => Number(s.replace(/[^\d]/g, ''));
const one = async (w, theme) => {
  const tag = `${ENGINE} ${w} ${theme}`;
  // mode: ok(그냥) · slow(늦춤) · cut(끊음)
  const open = async (mode, path) => {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, hasTouch: w < 768, colorScheme: theme });
    const p = await ctx.newPage();
    if (mode === 'slow') await p.route('**/start/pool.json*', async (r) => { await new Promise((x) => setTimeout(x, DELAY)); await r.continue().catch(() => {}); });
    if (mode === 'cut') await p.route('**/start/pool.json*', (r) => r.abort());
    await p.goto(base + path, { waitUntil: 'domcontentloaded' });
    return { ctx, p };
  };
  { // 늦춤: 어느 때나 숫자 0, 온 뒤에는 고른 조건의 수
    const { ctx, p } = await open('slow', '/find/filter/');
    const same = (x) => x.t === WAIT && !x.off && x.over <= 0;
    let x = await btn(p); ok(`${tag} 받는 중 열자마자`, same(x), x); const size = [x.w, x.h];
    for (const [name, sel] of [['공모전', '[data-cat="contest"]'], ['이번 주', '[data-due="week"]'], ['초기화', '[data-reset]'], ['공모전 다시', '[data-cat="contest"]']]) { await p.locator(sel).click(); x = await btn(p); ok(`${tag} 받는 중 ${name}`, same(x), x); }
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${theme}-받는중.png` });
    await counted(p); x = await btn(p); const late = num(x.t);
    ok(`${tag} 온 뒤 N건 보기, 크기 그대로`, /^[\d,]+건 보기$/.test(x.t) && !x.off && x.w === size[0] && x.h === size[1], x);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${theme}-온뒤.png` });
    await p.locator('#apply').click(); await p.waitForURL(/\/find\/$/); await findReady(p);
    const got = num(await p.textContent('#count')); ok(`${tag} 온 뒤 누르면 같은 수`, late > 0 && got === late, { late, got });
    await ctx.close();
    // 받는 동안 바로 누르기: 찾기에서 필터로 들어간 길
    const s = await open('slow', '/find/'); await findReady(s.p);
    await s.p.locator('#flt').click(); await s.p.waitForURL(/\/find\/filter\//); await s.p.locator('[data-cat="contest"]').click();
    const early = await btn(s.p); await s.p.locator('#apply').click(); await s.p.waitForURL(/\/find\/$/); await findReady(s.p);
    await s.p.waitForTimeout(300); const r = { early: early.t, chip: await s.p.evaluate(() => document.querySelector('[data-chip].on')?.dataset.chip), count: num(await s.p.textContent('#count')) };
    ok(`${tag} 받는 중 공모전 눌러 바로 보기`, r.early === WAIT && r.chip === 'contest' && r.count === late, { ...r, late });
    await s.ctx.close();
  }
  { // 끊음
    const { ctx, p } = await open('cut', '/find/filter/'); await p.waitForTimeout(600);
    await p.locator('[data-cat="contest"]').click(); const x = await btn(p); ok(`${tag} 못 받음`, x.t === WAIT && !x.off, x);
    await p.locator('#apply').click(); await p.waitForURL(/\/find\/$/); await p.waitForTimeout(1200);
    const err = await p.evaluate(() => document.body.innerText.split('\n').filter((t) => /불러오지 못|다시 불러/.test(t)));
    ok(`${tag} 못 받음에서 누르면 찾기의 오류 글`, err.length > 0, err); await ctx.close();
  }
  { // 0건: 좁은 조건을 차례로 골라 찾는다
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: theme }); const p = await ctx.newPage(); await p.goto(`${base}/find/filter/`); await counted(p);
    const opts = await p.evaluate(() => [...document.querySelectorAll('[data-facet]')].map((s) => [s.dataset.facet, [...s.options].map((o) => o.value).filter(Boolean)]));
    let zero = null; await p.locator('[data-due="week"]').click(); await p.locator('[data-cat="activity"]').click();
    for (const a of opts[0][1]) { for (const c of opts[1][1]) { await p.selectOption(`[data-facet="${opts[0][0]}"]`, a); await p.selectOption(`[data-facet="${opts[1][0]}"]`, c); const x = await btn(p); if (x.off) { zero = x; break; } } if (zero) break; }
    const url = p.url(); if (zero) await p.locator('#apply').click({ force: true }); await p.waitForTimeout(200);
    ok(`${tag} 0건은 안 눌림`, zero?.t === '맞는 공고가 없어요' && p.url() === url, zero); await ctx.close();
  }
};
for (const theme of ['light', 'dark']) await Promise.all([320, 390, 1280].map((w) => one(w, theme)));   // 폭 셋을 함께
await b.close(); console.log(`${ENGINE} ${n}개 가운데 틀림 ${bad}`); process.exit(bad ? 1 : 0);
