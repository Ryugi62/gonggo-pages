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
  { // 필터 화면에서 바꾸고 보기를 누르면 바꾼 조건(주소의 옛 c는 빠짐). 뒤로만 누르면 받은 주소 그대로
    // 서버가 그린 수(쉼표 없는 2687건)는 자료를 받기 전 값이라 기다린다 — 실제 주소에서 가끔 그 값을 읽었다(12/27)
    const toFilter = async (p) => { await p.locator('#flt').click(); await p.waitForURL(/\/find\/filter\//); await p.waitForFunction(() => /^[\d,]+건 보기$/.test((document.getElementById('apply')?.textContent ?? '').trim()) && !/^\d{4,}/.test((document.getElementById('apply')?.textContent ?? '').trim())); };
    const nOf = (p) => p.evaluate(() => document.getElementById('apply').textContent.replace(/[^\d]/g, ''));
    const back = async (p) => { await p.waitForURL((u) => !u.pathname.includes('/filter/')); await ready(p); await p.waitForTimeout(200); };
    let { ctx, p } = await open('?c=support');
    await toFilter(p); await p.locator('[data-cat="contest"]').click(); const want = await nOf(p);
    await p.locator('#apply').click(); await back(p);
    let x = await look(p); ok(`${tag} 필터에서 공모전 보기`, x.search === '' && x.count.replace(/,/g, '') === want && Number(want) > 0, { ...x, want });
    await p.reload(); await ready(p); x = await look(p); ok(`${tag} 필터 보기 뒤 새로고침`, x.search === '' && x.count.replace(/,/g, '') === want, x);
    await ctx.close();
    ({ ctx, p } = await open('?c=support'));
    await toFilter(p); await p.locator('[data-reset]').click(); const all = await nOf(p);
    await p.locator('#apply').click(); await back(p);
    x = await look(p); ok(`${tag} 필터 초기화 뒤 보기`, x.search === '' && x.count.replace(/,/g, '') === all && x.count === def.count, { ...x, all });
    await ctx.close();
    // 뒤로 가기 캐시로 돌아오는 길(pageshow persisted) — 헤드리스는 캐시를 안 써서 이벤트로 흉내 낸다. 저장한 조건은 공모전, 주소는 옛 c
    const bf = (mark) => p.evaluate((m) => { history.replaceState(history.state, '', location.pathname + '?c=support'); if (m) sessionStorage.setItem('gk_find_from_filter', String(Date.now())); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }, mark);
    ({ ctx, p } = await open('?c=support')); await toFilter(p); await p.locator('[data-cat="contest"]').click(); await p.locator('#apply').click(); await back(p);
    await bf(true); await p.waitForTimeout(300); x = await look(p); ok(`${tag} 캐시 복귀 필터 보기`, x.search === '' && x.count.replace(/,/g, '') === want, x);
    await bf(false); await p.waitForTimeout(300); x = await look(p); ok(`${tag} 캐시 복귀 표시 없음은 주소대로`, x.search === '?c=support' && x.chip === 'support', x);
    await ctx.close();
    ({ ctx, p } = await open('?c=support')); const before = await look(p);
    await toFilter(p); await p.locator('[data-cat="contest"]').click(); await p.locator('#back').click(); await back(p);
    x = await look(p); ok(`${tag} 필터에서 뒤로만`, x.search === '?c=support' && x.chip === 'support' && x.count === before.count, x);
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
