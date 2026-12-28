// SPEC §106 눌러 보기 — node scripts/support-topic-e2e.mjs <주소> [그림 폴더]. 지원사업 주제 네 쪽을 두 엔진·세 폭·두 테마로 동시에. 기록(/intent/)과 밖으로 나가는 요청은 막는다
import { createRequire } from 'node:module'; import { mkdirSync, readdirSync } from 'node:fs'; import { join } from 'node:path';
const { chromium, webkit } = createRequire(process.cwd() + '/package.json')('playwright-core');
const base = process.argv[2].replace(/\/$/, ''), OUT = process.argv[3]; if (OUT) mkdirSync(OUT, { recursive: true });
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), dirs = readdirSync(P), last = (s) => dirs.filter((d) => d.startsWith(s)).sort().at(-1);
const e = last('chromium_headless_shell-'), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const engines = { 크롬: await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') }), 사파리: await webkit.launch({ executablePath: join(P, last('webkit-'), 'pw_run.sh') }) };
const T = { housing: '월세와 주거', job: '취업과 면접', startup: '창업', 'small-business': '소상공인' };
let n = 0, bad = 0;
const one = async (en, w, scheme) => {
  const ctx = await engines[en].newContext({ viewport: { width: w, height: w > 900 ? 900 : 800 }, colorScheme: scheme, hasTouch: w < 900 }), p = await ctx.newPage(), at = `${en} ${w} ${scheme}`, errs = [];
  const ok = (name, v, info = '') => { n++; if (!v) { bad++; console.log('틀림', at, name, JSON.stringify(info)); } };
  p.on('pageerror', (x) => errs.push(String(x)));
  await p.route('**/*', (r) => (r.request().url().startsWith(base) && !r.request().url().includes('/intent/') ? r.continue() : r.abort()));
  const wide = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await p.goto(base + '/c/support/', { waitUntil: 'domcontentloaded' });
  ok('전체 목록 알약 넷', (await p.locator('.b-chips a').allTextContents()).join() === Object.values(T).join()); ok('전체 목록 옆 넘침', await wide() <= 0, await wide());
  if (OUT && en === '크롬') await p.screenshot({ path: `${OUT}/전체-${w}-${scheme}.png` });
  for (const [s, name] of Object.entries(T)) {
    await p.goto(base + '/c/support/', { waitUntil: 'domcontentloaded' }); await p.locator('.b-chips a', { hasText: name }).click(); await p.waitForURL(`**/c/support/${s}/`); await p.waitForSelector('.b-rows [data-mark]', { state: 'attached' });
    const g = await p.evaluate(() => ({ h: document.querySelector('h1').textContent, c: document.querySelector('.b-lead [data-b-count]').textContent, li: [...document.querySelectorAll('.b-list li[data-slug]')].filter((x) => !x.hidden).length, on: document.querySelector('.b-chips .on').textContent, side: getComputedStyle(document.querySelector('.b-side')).display !== 'none', sideOn: document.querySelector('.b-side a.on')?.textContent, past: [...document.querySelectorAll('.b-list li[data-slug]')].filter((x) => !x.hidden && x.dataset.rowDeadline < new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10)).length }));
    ok(s + ' 제목', g.h === `${name} 지원사업`, g.h); ok(s + ' 건수', Number(g.c) === g.li && g.li > 0, g); ok(s + ' 켜진 알약', g.on === name, g.on); ok(s + ' 지난 마감', g.past === 0, g.past); ok(s + ' 옆 칸', g.side === w > 900 && g.sideOn.startsWith(name), g); ok(s + ' 옆 넘침', await wide() <= 0, await wide());
    if (OUT && en === '크롬') await p.screenshot({ path: `${OUT}/${s}-${w}-${scheme}.png` });
    if (await p.locator('#b-soon-row').isVisible()) { await p.locator('#b-soon-row').click(); await p.waitForFunction(() => { const r = document.getElementById('soon-h').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }, null, { timeout: 4000 }).then(() => ok(s + ' 곧 마감 줄', true), () => ok(s + ' 곧 마감 줄', false)); }
    const m = p.locator('.b-rows [data-mark]').first(); await m.click(); ok(s + ' 저장', await m.getAttribute('aria-pressed') === 'true'); await m.click();
    const href = await p.locator('.b-rows a.row').first().getAttribute('href'); await p.locator('.b-rows a.row').first().click(); await p.waitForURL('**' + href); ok(s + ' 상세', await p.locator('h1').count() === 1);
    await p.goto(`${base}/c/support/${s}/cal/`, { waitUntil: 'domcontentloaded' }); ok(s + ' 캘린더', (await p.content()).includes(`support-${s}.ics`) && (await p.locator('.crumb').textContent()).includes('지원사업')); ok(s + ' 캘린더 넘침', await wide() <= 0);
  }
  ok('오류', !errs.length, errs); await ctx.close();
};
await Promise.all(Object.keys(engines).flatMap((en) => [320, 390, 1280].flatMap((w) => ['light', 'dark'].map((c) => one(en, w, c).catch((x) => { n++; bad++; console.log('멈춤', en, w, c, String(x).slice(0, 300)); })))));
for (const b of Object.values(engines)) await b.close();
console.log(`${n}개 가운데 틀림 ${bad}`); process.exit(bad ? 1 : 0);
