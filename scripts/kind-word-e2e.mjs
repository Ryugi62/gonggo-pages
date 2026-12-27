// §91 종류에 맞는 말 눌러 보기. 사용: [ENGINE=webkit] [SHOTS=폴더] node scripts/kind-word-e2e.mjs <주소>
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW);
const base = process.argv[2].replace(/\/$/, ''), ENGINE = process.env.ENGINE ?? 'chromium', SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const cat = await (await fetch(`${base}/app-data/catalog.json`)).json();
const kindOf = new Map(cat.map((x) => [x.slug, x.category]));
const word = (c) => (c === '공모전' || c === '해커톤' ? '대회' : '공고');
const far = (c, ban) => cat.find((x) => x.category === c && (x.aiUse === 'FORBIDDEN') === !!ban && (x.deadline ?? '') > '2027-01-05')?.slug;
const b = await pw[ENGINE].launch(); let bad = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) bad++; console.log(`${pass ? '맞음' : '틀림'} ${name} — ${JSON.stringify(got)}`); };
// 우리가 쓴 글만: 공고 이름, 원문, 비슷한 공고 줄은 뺀다
const ours = (p) => p.evaluate(() => { const q = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim()); return [...q('.cta-bar a.cta'), ...q('#acts-rows .row[href$="/read/"] .rt span'), ...q('#rel-h'), ...q('.rel-empty'), document.querySelector('.info-rows')?.getAttribute('aria-label')].filter(Boolean); });
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
for (const theme of ['light', 'dark']) for (const w of [320, 390, 1280]) {
  const open = async (o = {}) => { const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, deviceScaleFactor: 2, hasTouch: w < 768, colorScheme: theme }); const p = await ctx.newPage(); if (o.now) await p.clock.setFixedTime(new Date(o.now)); return { ctx, p }; };
  const tag = `${ENGINE} ${w} ${theme}`;
  for (const c of ['지원사업', '대외활동', '장학', '공모전', '해커톤']) {
    const slug = far(c); if (!slug) continue; const W = word(c), not = W === '대회' ? '공고' : '대회';
    let { ctx, p } = await open();
    await p.goto(`${base}/g/${slug}/`); await p.waitForTimeout(900);
    let t = await ours(p); ok(`${tag} ${c} 상세 ${slug}`, t.length >= 2 && t.every((x) => !x.includes(not)) && t[0].startsWith(`이 ${W}`) && await wide(p) <= 0, t);
    if (SHOTS && ['지원사업', '공모전'].includes(c)) { await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${theme}-${c}.png` }); await p.locator('#rel-h').scrollIntoViewIfNeeded().catch(() => {}); await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${theme}-${c}-아래.png` }); }
    // 주 버튼을 누르면 그 공고의 준비 화면
    await p.locator('.cta-bar a.cta').click(); await p.waitForURL(/\/start\/frame\//); ok(`${tag} ${c} 버튼 누름`, p.url().includes(slug), p.url().replace(base, '')); await ctx.close();
    // 이미 만든 초안이 있을 때
    ({ ctx, p } = await open()); await p.route('**/api/team/draft?**', (r) => r.fulfill({ json: { ok: true, preview: { heading: '가', text: '나' }, headings: ['가'] } }));
    await p.goto(`${base}/g/${slug}/`); await p.waitForTimeout(900); t = await ours(p);
    ok(`${tag} ${c} 만든 초안 있음`, t[0] === `이 ${W} 초안 보기` || t[0] === `이 ${W}로 준비 시작하기`, t[0]); await ctx.close();
    // 만든 날 뒤에 마감이 지났을 때
    ({ ctx, p } = await open({ now: '2030-01-01T12:00:00+09:00' })); await p.goto(`${base}/g/${slug}/`); await p.waitForTimeout(900); t = await ours(p);
    ok(`${tag} ${c} 마감 뒤`, t[0] === `지금 낼 수 있는 ${W} 보기` && t.every((x) => !x.includes(not)), t); await ctx.close();
    // AI 금지 공고의 준비 화면
    const ban = far(c, true); if (ban) { ({ ctx, p } = await open()); await p.goto(`${base}/start/frame/?g=${ban}`); await p.waitForTimeout(1500); const f = await p.locator('#title-forbid').textContent(); ok(`${tag} ${c} AI 금지 줄`, f.startsWith(`이 ${W}는 AI`), f); await ctx.close(); }
  }
  const { ctx, p } = await open(); await p.goto(`${base}/`);
  await p.evaluate(() => localStorage.setItem('gk_start', JSON.stringify({ status: '기창업', age: '30', field: '상경', goals: ['창업 자금'], hours: 8, region: '서울', mode: '대면 가능' })));
  await p.goto(`${base}/start/picks/`); await p.waitForSelector('#pick-bar:not([hidden])'); await p.waitForTimeout(900);
  for (let i = 0; i < 3; i++) {
    const t = await p.locator('#pick-cta').textContent(), s = new URL(await p.locator('#pick-cta').evaluate((a) => a.href)).searchParams.get('g'), W = word(kindOf.get(s));
    ok(`${tag} 맞는 대회 카드 ${i + 1} ${kindOf.get(s)}`, t.startsWith(`이 ${W}`), t);
    const more = p.locator('#more-picks li button'); if (i === 2 || await more.count() <= i) break; await more.nth(i).click(); await p.waitForTimeout(400);
  }
  await ctx.close();
}
await b.close(); console.log(`${ENGINE} 본 것 ${n} 틀림 ${bad}`); process.exit(bad ? 1 : 0);
