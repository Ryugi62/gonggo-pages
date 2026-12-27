// §103 고르는 칸 눌러 보기. 사용: [ENGINE=webkit] [SHOTS=폴더] node scripts/pick-e2e.mjs <주소>
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW);
const base = process.argv[2].replace(/\/$/, ''), ENGINE = process.env.ENGINE ?? 'chromium', SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const b = await pw[ENGINE].launch(); let bad = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) bad++; console.log(`${pass ? '맞음' : '틀림'} ${name} — ${JSON.stringify(got)}`); };
const SUB = { light: '%234e5968', dark: '%23b0b8c1' };
const PAGES = [
  { name: '필터', path: '/find/filter/', sels: ['[data-facet="topic"]', '[data-facet="audience"]'], h: 48, r: '12px', note: '.explore-note', open: async () => {} },
  { name: '메일', path: '/week/', sels: ['#sub-topic'], h: 48, r: '12px', input: '#sub-email', open: (p) => p.locator('#sub-open').click() },
  { name: '체커', path: '/check/', sels: ['#region'], h: 56, r: '16px', input: '#age', note: '#region ~ small', open: async (p) => { await p.locator('#next').click(); } },
];
const look = (p, sel) => p.evaluate((sel) => {
  const x = document.querySelector(sel), q = x.getBoundingClientRect(), k = getComputedStyle(x);
  const cv = document.createElement('canvas').getContext('2d'); cv.font = `${k.fontWeight} ${k.fontSize} ${k.fontFamily}`;
  const long = Math.max(...[...x.options].map((o) => cv.measureText(o.text).width));
  return { h: q.height, r: k.borderTopLeftRadius, app: k.appearance || k.webkitAppearance, pad: `${k.paddingLeft} ${k.paddingRight}`, arrow: k.backgroundImage, rep: k.backgroundRepeat, size: k.backgroundSize, pos: k.backgroundPosition, room: Math.floor(q.width - 58), long: Math.ceil(long), over: document.documentElement.scrollWidth - innerWidth };
}, sel);
const one = (w, theme) => Promise.all(PAGES.map(async (g) => {
  const tag = `${ENGINE} ${w} ${theme} ${g.name}`;
  const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, hasTouch: w < 768, colorScheme: theme });
  await ctx.route('**/intent/**', (r) => r.fulfill({ status: 204 }));   // 시험 방문이 실제 숫자에 섞이지 않게
  const p = await ctx.newPage();
  await p.goto(base + g.path, { waitUntil: 'load' });
  if (g.input === '#age') { const a = await p.evaluate(() => { const x = document.querySelector('#age'), k = getComputedStyle(x), s = x.parentElement.querySelector('small').getBoundingClientRect(); return { h: x.getBoundingClientRect().height, r: k.borderTopLeftRadius, pad: `${k.paddingLeft} ${k.paddingRight}`, img: k.backgroundImage, gap: +(s.top - x.getBoundingClientRect().bottom).toFixed(1) }; }); ok(`${tag} 나이 칸 그대로, 설명까지 8`, a.h === 56 && a.r === '16px' && a.pad === '16px 16px' && a.img === 'none' && a.gap === 8, a); }
  await g.open(p);
  for (const sel of g.sels) {
    const x = await look(p, sel);
    ok(`${tag} ${sel} 높이와 둥글기`, x.h === g.h && x.r === g.r && x.app === 'none', { h: x.h, r: x.r, app: x.app });
    ok(`${tag} ${sel} 여백과 화살표`, x.pad === '16px 40px' && x.arrow.includes(SUB[theme]) && x.rep === 'no-repeat' && /^20px( 20px)?$/.test(x.size) && /12px/.test(x.pos), { pad: x.pad, arrow: x.arrow.includes(SUB[theme]), rep: x.rep, size: x.size, pos: x.pos });
    ok(`${tag} ${sel} 긴 글 안 잘림, 넘침 0`, x.long <= x.room && x.over <= 0, { long: x.long, room: x.room, over: x.over });
  }
  if (g.note) { const d = await p.evaluate(([s, n]) => { const e = document.querySelector(n), r = e.getBoundingClientRect(); return { gap: +(r.top - document.querySelector(s).getBoundingClientRect().bottom).toFixed(1), below: getComputedStyle(e).marginBottom }; }, [g.sels[0], g.note]); ok(`${tag} 설명 글까지 8`, d.gap === 8 && (g.name !== '필터' || d.below === '24px'), d); }
  if (g.name === '메일') { const e = await p.evaluate(() => { const k = getComputedStyle(document.querySelector('#sub-email')); return { h: document.querySelector('#sub-email').getBoundingClientRect().height, pad: `${k.paddingLeft} ${k.paddingRight}`, bg: k.backgroundColor, same: k.backgroundColor === getComputedStyle(document.querySelector('#sub-topic')).backgroundColor }; }); ok(`${tag} 이메일 칸 그대로, 바탕 같음`, e.h === 48 && e.pad === '16px 16px' && e.same, e); }
  const s = p.locator(g.sels[0]);
  await s.scrollIntoViewIfNeeded();
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${theme}-${g.name}.png` });
  // 키보드로 온 초점: 앞 칸에서 Tab(사파리 엔진은 Alt+Tab)
  await p.keyboard.press('Shift'); await s.focus();
  const f = await s.evaluate((x) => { const k = getComputedStyle(x), c = document.createElement('i'); c.style.color = 'var(--brand)'; document.body.append(c); const brand = getComputedStyle(c).color; c.remove(); return { w: k.outlineWidth, st: k.outlineStyle, off: k.outlineOffset, brand: k.outlineColor === brand }; });
  ok(`${tag} 키보드 초점`, f.w === '2px' && f.st === 'solid' && f.off === '2px' && f.brand, f);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${theme}-${g.name}-초점.png` });
  // 고른 값
  if (g.name === '필터') await p.waitForFunction(() => /건 보기$/.test(document.getElementById('apply').textContent.trim()), null, { timeout: 20000 });
  const t0 = g.name === '필터' ? await p.textContent('#apply') : '';
  await s.selectOption({ index: 1 });
  const v = await s.evaluate((x) => ({ i: x.selectedIndex, h: x.getBoundingClientRect().height }));
  const t1 = g.name === '필터' ? await p.textContent('#apply') : '';
  ok(`${tag} 고르면 값이 남고 높이 그대로`, v.i === 1 && v.h === g.h && (g.name !== '필터' || t0 !== t1), { ...v, t0, t1 });
  if (g.name === '체커') { await p.locator('#next').click(); await p.waitForFunction(() => !document.getElementById('result').hidden && document.getElementById('n-ok').textContent !== '0건', null, { timeout: 20000 }); ok(`${tag} 결과까지 감`, true, await p.textContent('#n-ok')); }
  await ctx.close();
}));
for (const w of [320, 390, 1280]) for (const t of ['light', 'dark']) await one(w, t);
await b.close();
console.log(`${ENGINE} 모두 ${n}, 틀림 ${bad}`); process.exit(bad ? 1 : 0);
