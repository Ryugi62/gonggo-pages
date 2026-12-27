// §99 개인 접수 안내 눌러 보기. 사용: [ENGINE=webkit] [SHOTS=폴더] [PW=playwright 폴더] npx tsx scripts/policy-notice-e2e.mjs <주소>
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { policyNotice } from '../src/domain/youthPolicy.ts';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW);
const base = process.argv[2].replace(/\/$/, ''), ENGINE = process.env.ENGINE ?? 'chromium', SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const all = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.filter((l) => policyNotice(l));
const jobs = [];
for (const w of [320, 390, 1280]) for (const theme of ['light', 'dark']) for (const l of all) for (const read of [false, true]) jobs.push({ w, theme, l, read });
const b = await pw[ENGINE].launch(); let bad = 0, n = 0, none = 0; const heights = {};
const see = (p, want) => p.evaluate((want) => {
  const seen = (e) => e && e.getClientRects().length > 0, box = (e) => e.getBoundingClientRect();
  const walk = document.createTreeWalker(document.querySelector('main'), 4); let times = 0, t;
  while ((t = walk.nextNode())) if (seen(t.parentElement) && !t.parentElement.closest('script,style')) times += t.textContent.split(want).length - 1;
  const badge = document.querySelector('.fit-badge.no'), src = [...document.querySelectorAll('main a')].filter((a) => seen(a) && a.textContent.includes('원문 보기')), s = src[0];
  const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => x / 255).map((x) => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const ratio = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const cs = badge && getComputedStyle(badge);
  return { times, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, badgeH: badge ? Math.round(box(badge).height) : null, badgeInk: badge ? ratio(cs.color, cs.backgroundColor) : null,
    desc: document.querySelector('meta[name=description]').content, labels: [...document.querySelectorAll('.irow .il')].map((e) => e.textContent), src: src.length, href: s?.href, blank: s?.target, srcH: s ? box(s).height : null, gap: s && badge ? Math.round(box(s).top - box(badge).bottom) : null,
    ended: /끝난 원문|주관 기관의 최신|이미 끝난 공고라서/.test([...document.querySelectorAll('main b,main p,main span')].filter(seen).map((e) => e.textContent).join('\n')),
    srcInk: s ? ratio(getComputedStyle(s).color, getComputedStyle(document.body).backgroundColor) : null };
}, want);
async function one({ w, theme, l, read }) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, colorScheme: theme, locale: 'ko-KR' }), p = await ctx.newPage();
  const path = `/g/${l.slug}/${read ? 'read/' : ''}`;
  try {
    const r = await p.goto(base + path, { waitUntil: 'load' });
    if (r.status() === 404 && read) { none++; return; }
    const want = policyNotice(l), v = await see(p, want), wrong = [];
    const ok = (name, pass) => { if (!pass) wrong.push(name); };
    ok('안내 한 번', v.times === 1); ok('옆 넘침 0', v.over <= 0); ok('표시 한 줄', v.badgeH === 26); ok('표시 글자 대비', v.badgeInk >= 4.5); ok('끝난 말 0', !v.ended);
    if (!read) { ok('공유 설명', v.desc.includes(want) && !v.desc.includes('접수 끝남')); ok('마감 줄 없음', !v.labels.includes('마감') && v.labels.at(-1) === '원문'); ok('원문 하나', v.src === 1 && v.href === new URL(l.url).href && v.blank === '_blank'); ok('누르는 높이', v.srcH >= 44); ok('표시와 원문 사이', v.gap <= 90); ok('원문 글자 대비', v.srcInk >= 4.5); }
    heights[v.badgeH] = (heights[v.badgeH] ?? 0) + 1; n++;
    if (wrong.length) { bad++; console.log('틀림', ENGINE, w, theme, path, wrong.join(', '), JSON.stringify(v)); }
    if (SHOTS && ['g-46dc76fe', 'g-6ec3706b', 'g-fcf930a9'].includes(l.slug)) await p.screenshot({ path: join(SHOTS, `${ENGINE}-${l.slug}${read ? '-read' : ''}-${w}-${theme}.png`) });
  } finally { await ctx.close(); }
}
let at = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (at < jobs.length) await one(jobs[at++]); }));
// 진짜로 눌러 새 창이 온통청년 원문으로 가는지(바깥에는 묻지 않고 주소만 본다)
const l = all.find((x) => x.slug === 'g-46dc76fe') ?? all[0], ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(); let asked = null;
await ctx.route(/youthcenter/, (r) => { asked ??= r.request().url(); return r.fulfill({ body: 'ok' }); });
await p.goto(`${base}/g/${l.slug}/`); const [pop] = await Promise.all([ctx.waitForEvent('page'), p.click('.iv-src')]); await pop.waitForLoadState().catch(() => {});
if (asked !== l.url) { bad++; console.log('틀림 누르기', asked, l.url); }
await b.close(); console.log(`${ENGINE} 공고 ${all.length} · 잰 화면 ${n} · 읽는 법 없는 쪽 ${none} · 틀림 ${bad} · 표시 높이`, heights, '· 누르기', asked === l.url);
process.exit(bad ? 1 : 0);
