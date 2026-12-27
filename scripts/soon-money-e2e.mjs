// 곧 열릴 쪽 펼친 예산(SPEC §92): 모든 줄을 눌러 예산 칸 글이 원문 자료의 두 금액과 맞는지, 금액 가운데서 줄이 끊기거나 넘치지 않는지 본다.
// 사용: node scripts/soon-money-e2e.mjs <주소>  ENGINE=chromium|webkit THEME=light|dark WIDTHS=320,390,1280 SHOTS=<폴더>
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
const pw = createRequire(import.meta.url)('playwright-core');
const base = process.argv[2].replace(/\/$/, ''), { ENGINE = 'chromium', THEME = 'light', SHOTS } = process.env;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const file = readdirSync('data').find((f) => /^upcoming.*\.json$/.test(f)); const raw = JSON.parse(readFileSync(`data/${file}`, 'utf8')); const src = Array.isArray(raw) ? raw : raw.rows ?? raw.items;
// 기대 글은 화면 코드를 안 쓰고 원문 칸에서 따로 만든다
const amt = (s) => (Number(String(s ?? '').replace(/,/g, '')) > 0 ? `${s.trim()}억 원` : null);
const want = new Map(src.map((u) => { const a = amt(u.budget), t = amt(u.total); return [u.id, a && t && a !== t ? [`새로 모집 ${a}`, `사업 전체 ${t}`] : a ? [a] : t ? [`사업 전체 ${t}`] : []]; }));
const b = await pw[ENGINE].launch(); let bad = 0;
for (const w of (process.env.WIDTHS ?? '320,390,1280').split(',').map(Number)) {
  const p = await (await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, hasTouch: w < 768, colorScheme: THEME })).newPage();
  await p.goto(`${base}/soon/`); await p.waitForFunction(() => document.getElementById('up-main').dataset.ready === '1', null, { timeout: 15000 });
  const got = await p.evaluate(async (narrow) => {
    const out = [], n = document.querySelectorAll('#up-list li').length;
    for (let i = 0; i < n; i++) {
      const li = () => document.querySelectorAll('#up-list li')[i]; const name = li().querySelector('b').textContent;
      li().querySelector('button.row').click(); await new Promise((r) => setTimeout(r, 0));
      const box = narrow ? li().querySelector('.up-more') : document.querySelector('#listing-preview .up-more');
      const dt = [...(box?.querySelectorAll('dt') ?? [])].find((d) => d.textContent === '예산'), dd = dt?.nextElementSibling;
      // 화면에 보이는 줄: 글자마다 자리를 재서 같은 높이끼리 묶는다
      const lines = []; let top = null;
      if (dd) { const tw = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT); for (let t; (t = tw.nextNode());) for (let k = 0; k < t.length; k++) { const r = document.createRange(); r.setStart(t, k); r.setEnd(t, k + 1); const c = r.getClientRects()[0]; if (!c) continue; if (top === null || Math.abs(c.top - top) > 8) { lines.push(''); top = c.top; } lines[lines.length - 1] += t.data[k]; } }
      out.push({ id: li().dataset.id ?? li().id ?? '', name, open: !!box, lines: lines.map((s) => s.trim()), over: dd ? dd.scrollWidth - dd.clientWidth : 0 });
      if (narrow) li().querySelector('button.row').click();
    }
    return { out, page: document.documentElement.scrollWidth - innerWidth };
  }, w < 800);
  const json = await (await p.request.get(`${base}/soon/soon.json`)).json(); const rows = Array.isArray(json) ? json : json.rows;
  const names = new Map(); rows.forEach((r) => names.set(r.biz, [...(names.get(r.biz) ?? []), r.id]));
  const kinds = [0, 0, 0]; let wrong = 0;
  for (const g of got.out) {
    // 이름이 같은 줄이 있으면 나온 차례로 짝짓는다(soon.json 차례 = 화면 차례)
    const id = names.get(g.name)?.shift(), e = want.get(id); if (e) kinds[e.length]++;
    if (!e || !g.open || g.over > 0 || JSON.stringify(e) !== JSON.stringify(g.lines)) { wrong++; if (wrong <= 5) console.log('틀림', w, g.name, '기대', e, '화면', g.lines, '넘침', g.over); }
  }
  if (got.page > 0 || got.out.length !== want.size) { wrong++; console.log('틀림', w, '쪽 넘침', got.page, '줄 수', got.out.length, want.size); }
  if (SHOTS) for (const q of ['모두의 창업프로젝트', '투자연계기술개발(R&D)(팁스)']) {
    const i = got.out.findIndex((g) => g.name === q); const li = p.locator('#up-list li').nth(i); if (i < 0) { console.log('사진 줄 없음', q); wrong++; continue; }
    await li.locator('button.row').click(); await li.evaluate((x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/${ENGINE}-${w}-${THEME}-${q.slice(0, 4)}.png` });
  }
  console.log(`${ENGINE} ${THEME} ${w}: ${got.out.length}줄 · 두 금액 ${kinds[2]} · 하나 ${kinds[1]} · 없음 ${kinds[0]} · 틀림 ${wrong}`); bad += wrong;
}
await b.close(); process.exit(bad ? 1 : 0);
