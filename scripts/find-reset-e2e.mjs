// §93 찾기 주소에 남는 옛 조건 눌러 보기. 사용: [ENGINE=webkit] [SHOTS=폴더] node scripts/find-reset-e2e.mjs <주소>
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW);
const base = process.argv[2].replace(/\/$/, ''), ENGINE = process.env.ENGINE ?? 'chromium', SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const b = await pw[ENGINE].launch(); let bad = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) bad++; console.log(`${pass ? '맞음' : '틀림'} ${name} — ${JSON.stringify(got)}`); };
const NONE = encodeURIComponent('zzqqxx없는말');
const ready = (p) => p.waitForFunction(() => document.getElementById('find-loading')?.hidden && !document.getElementById('list-wrap').hasAttribute('aria-busy') && document.querySelector('#count')?.textContent);
const look = (p) => p.evaluate(() => ({ search: location.search, q: document.getElementById('q').value, chip: document.querySelector('[data-chip].on')?.dataset.chip ?? '', sort: document.getElementById('sort-label').textContent, rows: document.querySelectorAll('#list-wrap a.row').length, empty: !document.getElementById('empty').hidden, count: document.getElementById('count').textContent, first: document.querySelector('#list-wrap a.row')?.getAttribute('href') ?? '', hist: history.length }));
for (const w of [390, 1280]) for (const path of ['/find/', '/']) {
  const tag = `${ENGINE} ${w} ${path}`;
  const open = async (qs) => { const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, hasTouch: w < 768 }); const p = await ctx.newPage(); await p.goto(`${base}${path}${qs}`); await ready(p); return { ctx, p }; };
  const plain = await open(''); const def = await look(plain.p); await plain.ctx.close();
  const isDef = (x) => !/[?&][qcs]=/.test(x.search) && x.q === '' && x.chip === def.chip && x.sort === def.sort && x.rows === def.rows && x.count === def.count && x.first === def.first && !x.empty;
  for (const qs of [`?q=${NONE}`, `?q=${NONE}&c=support&s=late`, `?utm_source=x&q=${NONE}`]) {
    const { ctx, p } = await open(qs); const a = await look(p);
    ok(`${tag} ${decodeURIComponent(qs)} 열면 결과 없음`, a.empty && a.rows === 0 && a.search === `${qs}`, a);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}${path === '/' ? '-홈' : ''}-전.png` });
    await p.locator('#reset-find').click(); const z = await look(p);
    ok(`${tag} 초기화`, isDef(z) && z.hist === a.hist, z);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}${path === '/' ? '-홈' : ''}-후.png` });
    if (qs.includes('utm')) ok(`${tag} 다른 값은 남음`, z.search === '?utm_source=x', z.search);
    await p.reload(); await ready(p); const r = await look(p); ok(`${tag} 초기화 뒤 새로고침`, isDef(r), r);
    await ctx.close();
  }
  { // 같은 꼴: 주소로 들어온 뒤 조건을 바꾸고 새로고침하거나 상세에 다녀와도 바꾼 조건 그대로
    const { ctx, p } = await open('?c=support'); const a = await look(p); ok(`${tag} ?c=support 열기`, a.chip === 'support' && a.search === '?c=support', a);
    await p.reload(); await ready(p); ok(`${tag} 안 바꾸면 주소 그대로`, (await look(p)).search === '?c=support', '');
    await p.locator('[data-chip="contest"]').click(); let x = await look(p); ok(`${tag} 칩 바꿈`, x.chip === 'contest' && x.search === '', x);
    await p.reload(); await ready(p); x = await look(p); ok(`${tag} 칩 바꾼 뒤 새로고침`, x.chip === 'contest', x);
    await p.goto(`${base}/find/?c=support`); await ready(p); await p.locator('[data-chip="contest"]').click();
    await p.locator('#list-wrap a.row').first().click(); await p.waitForURL(/\/g\//); await p.goBack(); await ready(p); x = await look(p); ok(`${tag} 상세 다녀옴`, x.chip === 'contest', x);
    await ctx.close();
  }
  { const { ctx, p } = await open(`?q=${encodeURIComponent('창업')}`); await p.locator('#q').fill(''); let x = await look(p); ok(`${tag} 검색어를 손으로 지움`, x.q === '' && x.search === '' && x.count === def.count, x);
    await p.reload(); await ready(p); x = await look(p); ok(`${tag} 지운 뒤 새로고침`, isDef(x), x); await ctx.close(); }
  { // 자료가 오기 전에 바꿨을 때
    const ctx = await b.newContext({ viewport: { width: w, height: 844 } }); const p = await ctx.newPage(); await p.route('**/start/pool.json', async (r) => { await new Promise((s) => setTimeout(s, 1500)); await r.continue(); });
    await p.goto(`${base}${path}?q=${NONE}`); await p.locator('#q').fill('창업'); await ready(p); await p.waitForTimeout(200); let x = await look(p); ok(`${tag} 받는 중 바꿈`, x.q === '창업' && x.search === '' && x.rows > 0, x);
    await p.reload(); await ready(p); x = await look(p); ok(`${tag} 받는 중 바꾼 뒤 새로고침`, x.q === '창업', x); await ctx.close(); }
}
await b.close(); console.log(`${ENGINE} 본 것 ${n} 틀림 ${bad}`); process.exit(bad ? 1 : 0);
