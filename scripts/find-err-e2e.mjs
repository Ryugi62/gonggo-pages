// §104 목록을 못 받았을 때 고른 조건 눌러 보기. 사용: [ENGINE=webkit] [SHOTS=폴더] node scripts/find-err-e2e.mjs <주소>
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW);
const base = process.argv[2].replace(/\/$/, ''), ENGINE = process.env.ENGINE ?? 'chromium', SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const b = await pw[ENGINE].launch(); let bad = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) bad++; console.log(`${pass ? '맞음' : '틀림'} ${name} — ${JSON.stringify(got)}`); };
const Q = (o = {}) => JSON.stringify({ text: '', chip: 'all', sort: 'soon', due: 'all', shown: 30, topic: '', audience: '', y: 0, ...o });
const MANY = { text: '창업', chip: 'hackathon', due: 'month', topic: '디자인', audience: '창업자' };
const look = (p) => p.evaluate(() => {
  const $ = (i) => document.getElementById(i), v = (i) => ($(i).hidden ? '' : $(i).textContent), seen = (e) => !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const r = (e) => { const q = e.getBoundingClientRect(); return [q.x, q.y + scrollY, q.width, q.height].map(Math.round).join(); };
  let saved = null; try { saved = JSON.parse(sessionStorage.gk_find); } catch { /* 없음 */ }
  return { on: [...document.querySelectorAll('[data-chip].on')].map((c) => c.dataset.chip).join(), pressed: [...document.querySelectorAll('[data-chip][aria-pressed=true]')].map((c) => c.dataset.chip).join(),
    ap: v('applied'), facet: v('facet-clear'), soon: v('soon-chip'), badge: v('flt-badge'), flt: $('flt').getAttribute('aria-label'), q: $('q').value, search: location.search,
    saved: saved && { text: saved.text, chip: saved.chip, due: saved.due ?? 'all', topic: saved.topic ?? '', y: saved.y }, soonSaved: sessionStorage.gk_find_soon ?? '',
    err: !$('err').hidden, list: !$('list-wrap').hidden && seen($('list-wrap')), sk: $('list-wrap').classList.contains('sk'), count: seen($('count')) ? $('count').textContent : '', sort: seen($('sort')), note: seen($('ai-note')), empty: !$('empty').hidden,
    pos: [...document.querySelectorAll('.find-chips .chip:not([hidden]),#facet-clear:not([hidden]),#flt,#flt-badge')].map(r).join(' '), cat: $('cat-h').getBoundingClientRect().top + scrollY >= innerHeight, over: document.documentElement.scrollWidth - innerWidth, focus: document.activeElement?.dataset?.chip ?? document.activeElement?.id ?? '' };
});
const errUp = async (p) => { await p.waitForFunction(() => !document.getElementById('err').hidden); await p.waitForTimeout(200); };
const ready = async (p) => { await p.waitForFunction(() => document.getElementById('find-loading')?.hidden && !document.getElementById('find-meta').classList.contains('wait') && !document.getElementById('list-wrap').hasAttribute('aria-busy'), null, { timeout: 15000 }); await p.waitForTimeout(250); };
const quiet = (x) => x.err && !x.list && !x.count && !x.sort && !x.note && !x.empty && x.over <= 0 && x.cat;   // 목록 자리는 오류만, 모르는 수는 안 보임
const one = async (w, theme) => {
  const h = w === 320 ? 568 : w < 768 ? 844 : 900;
  const open = async (mode, path, state, soon) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 768, colorScheme: theme }); const p = await ctx.newPage(); p.setDefaultTimeout(15000);
    const net = { mode }; await p.route('**/start/pool.json*', async (r) => { if (net.mode === 'cut') return r.abort(); if (net.mode === 'slow') await new Promise((s) => setTimeout(s, 3000)); return r.continue().catch(() => {}); });
    if (state || soon) { await p.goto(`${base}/about/`, { waitUntil: 'domcontentloaded' }); await p.evaluate(([s, k]) => { if (s) sessionStorage.setItem('gk_find', s); if (k) sessionStorage.setItem('gk_find_soon', '1'); }, [state, soon]); }
    await p.goto(base + path, { waitUntil: 'domcontentloaded' }); return { ctx, p, net };
  };
  await Promise.all(['/find/', '/'].map(async (path) => {   // 두 주소를 함께
    const tag = `${ENGINE} ${w} ${theme} ${path}`;
    for (const [name, q] of [['보통', { chip: 'contest', due: 'week' }], ['많음', MANY]]) {   // 자료가 온 화면과 칩, 자리가 같다
      const good = await open('ok', path, Q(q)); await ready(good.p); const g = await look(good.p); await good.ctx.close();
      const cut = await open('cut', path, Q(q)); await errUp(cut.p); const c = await look(cut.p);
      const same = (x) => ['on', 'pressed', 'ap', 'facet', 'badge', 'flt', 'q', 'pos'].every((k) => x[k] === g[k]);
      ok(`${tag} 끊음 ${name}: 자료 온 때와 같은 칩과 자리`, same(c) && quiet(c) && !!c.ap && !!c.badge, { c, g: g.pos });
      if (SHOTS) await cut.p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${theme}${path === '/' ? '-홈' : ''}-${name}.png` });
      await cut.p.locator('#retry').click(); await errUp(cut.p); let x = await look(cut.p); ok(`${tag} ${name} 다시 못 받음`, same(x) && quiet(x), x);
      cut.net.mode = 'ok'; await cut.p.locator('#retry').click(); await ready(cut.p); x = await look(cut.p);
      ok(`${tag} ${name} 다시 불러오면 고른 조건의 결과`, same(x) && !x.err && x.count === g.count && x.count !== '', { got: x.count, want: g.count }); await cut.ctx.close();
    }
    { // 못 받은 채 바꾸기: 바로 바뀌고 저장되고, 새로 고쳐도 필터로 가도 그대로
      const { ctx, p, net } = await open('cut', `${path}?c=contest&utm_source=x`, Q({ due: 'week', topic: '디자인' })); await errUp(p);
      let x = await look(p); ok(`${tag} 주소 조건도 보임`, x.on === 'contest' && x.search === '?c=contest&utm_source=x' && quiet(x), x);
      await p.locator('[data-chip=support]').click(); x = await look(p); ok(`${tag} 지원사업 누름`, x.on === 'support' && x.pressed === 'support' && x.saved?.chip === 'support' && x.saved.due === 'week' && x.search === '?utm_source=x' && quiet(x), x);
      await p.reload({ waitUntil: 'domcontentloaded' }); await errUp(p); x = await look(p); ok(`${tag} 누른 뒤 새로 고침`, x.on === 'support' && !!x.ap && !!x.facet && quiet(x), x);
      await p.locator('#applied').click({ timeout: 2000 }).catch(() => {}); x = await look(p); ok(`${tag} 이번 주 ✕`, !x.ap && x.saved?.due === 'all' && !!x.facet && quiet(x), x);
      await p.locator('#facet-clear').click({ timeout: 2000 }).catch(() => {}); x = await look(p); ok(`${tag} 분야 ✕`, !x.facet && !x.badge === false && x.badge === '1' && x.saved?.topic === '' && quiet(x), x);
      await p.locator('#q').pressSequentially('창업'); x = await look(p); ok(`${tag} 검색어 침`, x.q === '창업' && x.saved?.text === '창업' && x.saved.y === 0 && x.focus === 'q' && quiet(x), x);
      await p.locator('#flt').click(); await p.waitForURL(/\/find\/filter\//); await p.waitForTimeout(200);
      let f = await p.evaluate(() => ({ cat: document.querySelector('[data-cat].on')?.dataset.cat, due: document.querySelector('[data-due].on')?.dataset.due, saved: JSON.parse(sessionStorage.gk_find) })); ok(`${tag} 필터로 가면 바꾼 조건`, f.cat === 'support' && f.due === 'all' && f.saved.text === '창업', f);
      await p.locator('[data-cat="contest"]').click(); await p.locator('[data-due="week"]').click(); await p.locator('#apply').click(); await p.waitForURL((u) => !u.pathname.includes('/filter/')); await errUp(p);
      x = await look(p); ok(`${tag} 필터에서 골라 넘어옴`, x.on === 'contest' && !!x.ap && x.badge === '2' && x.q === '창업' && quiet(x), x);
      await p.locator('#applied').click({ timeout: 2000 }).catch(() => {}); net.mode = 'ok'; await p.locator('#retry').click(); await ready(p); x = await look(p);
      const w2 = await open('ok', path, Q({ chip: 'contest', text: '창업' })); await ready(w2.p); const want = (await look(w2.p)).count; await w2.ctx.close();
      ok(`${tag} 바꾼 뒤 다시 불러오기`, x.on === 'contest' && !x.ap && x.count === want && x.saved?.due === 'all', { got: x.count, want }); await ctx.close();
    }
    { // 뒤로 가기 캐시로 돌아오는 길(헤드리스는 이벤트로 흉내)
      const { ctx, p } = await open('cut', path); await errUp(p); let x = await look(p); ok(`${tag} 고른 조건 없음`, x.on === 'all' && !x.ap && !x.badge && !x.facet && !x.soon && quiet(x), x);
      await p.evaluate((s) => { sessionStorage.setItem('gk_find', s); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }, Q({ chip: 'contest', due: 'week' })); x = await look(p); ok(`${tag} 캐시 복귀`, x.on === 'contest' && !!x.ap && x.badge === '2', x); await ctx.close();
    }
    { const { ctx, p } = await open('cut', path, Q(), true); await errUp(p); let x = await look(p); ok(`${tag} 3일 안 마감만 보던 중`, !!x.soon && quiet(x), x);
      await p.locator('#soon-chip').click({ timeout: 2000 }).catch(() => {}); x = await look(p); ok(`${tag} 3일 안 마감 ✕`, !x.soon && x.soonSaved === '' && x.focus === 'all' && quiet(x), x); await ctx.close(); }
    { // 늦춤: 받는 중에도 같은 칩, 받는 중에 바꾼 것도 바로
      const { ctx, p } = await open('slow', path, Q(MANY)); await p.waitForFunction(() => document.getElementById('list-wrap').getAttribute('aria-busy') === 'true'); let x = await look(p);
      ok(`${tag} 받는 중`, x.on === '' && !!x.ap && !!x.facet && x.badge === '4' && x.sk && !x.count && !x.err && x.over <= 0, x);
      await p.locator('[data-chip=contest]').click(); x = await look(p); ok(`${tag} 받는 중 공모전 누름`, x.on === 'contest' && x.saved?.chip === 'contest' && x.sk, x);
      await ready(p); x = await look(p); ok(`${tag} 온 뒤에도 그대로`, x.on === 'contest' && x.badge === '4' && x.count !== '', x); await ctx.close(); }
  }));
};
for (const theme of ['light', 'dark']) await Promise.all([320, 390, 1280].map((w) => one(w, theme)));
await b.close(); console.log(`${ENGINE} ${n}개 가운데 틀림 ${bad}`); process.exit(bad ? 1 : 0);
