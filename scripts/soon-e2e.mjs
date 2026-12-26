// 곧 열릴 공고(정한모양-곧열릴공고-2026-12-27) 걸어 보기: 곧 열릴 쪽, 첫 화면 넷째 칩, 찾기의 곧 열림 줄 둘.
// 사용: node scripts/soon-e2e.mjs [주소] — 주소가 없으면 dist를 띄움. ENGINE=chromium|webkit, THEME=light|dark, SHOTS=<폴더>면 사진. OUT=<파일>에 결과 JSON.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const PW = process.env.PW ?? join(process.cwd(), 'node_modules/playwright-core');
const pw = createRequire(join(PW, 'package.json'))(PW);
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
let base = process.argv.slice(2).find((a) => a.startsWith('http'))?.replace(/\/$/, ''), server;
if (!base) {
  server = createServer((q, r) => {
    let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
}
const ENGINE = process.env.ENGINE ?? 'chromium', THEME = process.env.THEME ?? 'light', SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const b = await pw[ENGINE].launch();
const res = { engine: `${ENGINE} ${b.version()}`, theme: THEME, base, checks: [] };
const ok = (name, pass, got) => { res.checks.push({ name, pass: !!pass, got }); console.log(`${pass ? '맞음' : '틀림'} ${name}${got !== undefined ? ` — ${typeof got === 'string' ? got : JSON.stringify(got)}` : ''}`); };
const page = async (w) => {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, deviceScaleFactor: 2, hasTouch: w < 768, colorScheme: THEME });
  const p = await ctx.newPage();
  if (ENGINE === 'chromium') await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  return { ctx, p };
};
const shot = async (p, name) => { if (SHOTS) { await p.mouse.move(1, 1); await p.waitForTimeout(250); } if (SHOTS) await p.screenshot({ path: `${SHOTS}/${ENGINE}-${name}-${THEME}.png` }); };
const settle = (p) => p.waitForFunction(() => document.getElementById('up-main').dataset.ready === '1', null, { timeout: 15000 });
const cls = (p) => (ENGINE === 'chromium' ? p.evaluate(() => Math.round(window.__cls * 10000) / 10000) : null);

for (const w of [390, 1280]) {
  const { ctx, p } = await page(w);
  // 1. 곧 열릴 쪽 처음 열기
  await p.goto(`${base}/soon/`); const serverRows = await p.$$eval('#up-list li', (x) => x.length);
  await settle(p); await p.waitForTimeout(400);
  const n = await p.$$eval('#up-list li', (x) => x.length);
  ok(`${w} 곧 열릴 쪽 줄 수(서버 ${serverRows} → 스크립트)`, n === 389, n);
  ok(`${w} 머리 한 줄`, (await p.textContent('#up-sub')) === '2027년에 열릴 창업 지원사업 389건', await p.textContent('#up-sub'));
  const chips = await p.$$eval('#up-months a', (x) => x.map((a) => a.textContent));
  ok(`${w} 달 칩`, chips.join(',') === '1월82,2월104,3월119,4월39,5월18,6월10,7월 이후17', chips.join(','));
  if (cls(p) !== null) ok(`${w} 열 때 밀림 0.1 아래`, (await cls(p)) < 0.1, await cls(p));
  const tag = await p.textContent('#up-list li .bd'); ok(`${w} 첫 줄 꼬리표`, /월 예정$/.test(tag), tag);
  const first = await p.textContent('#up-list li b'); ok(`${w} 첫 줄 이름(전국·예산 큰 순)`, first === '초격차 스타트업 프로젝트', first);
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`${w} 옆으로 넘침 0`, over <= 0, over);
  await shot(p, `${w}-1곧열릴쪽`);
  // 2. 달 칩 누르면 그 달 머리로, 칩이 켜짐
  await p.click('#up-months a[data-key="2027-03"]'); await p.waitForTimeout(2000);
  const head = await p.evaluate(() => { const h = document.getElementById('m-2027-03').getBoundingClientRect().top; const bar = document.querySelector('.up-months').getBoundingClientRect().bottom; return { h: Math.round(h), bar: Math.round(bar), on: document.querySelector('#up-months a.on')?.dataset.key }; });
  ok(`${w} 3월 칩 → 3월 머리가 달 줄 바로 아래, 3월 켜짐`, Math.abs(head.h - head.bar) <= 2 && head.on === '2027-03', head);
  await shot(p, `${w}-2삼월로`);
  // 3. 줄 누르기: 폰은 펼침, PC는 오른쪽 칸
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
  const t0 = Date.now(); await p.click('#up-list li button.row'); const dt = Date.now() - t0;
  if (w < 800) {
    const ex = await p.evaluate(() => ({ a: document.querySelector('#up-list li button.row').getAttribute('aria-expanded'), more: !!document.querySelector('#up-list li .up-more'), dl: document.querySelector('#up-list li .up-dl')?.innerText.split('\n').slice(0, 2) }));
    ok(`${w} 누르면 그 자리에서 펼침`, ex.a === 'true' && ex.more, ex);
    await shot(p, `${w}-3펼침`);
    await p.click('#up-list li button.row'); ok(`${w} 다시 누르면 접힘`, !(await p.$('#up-list li .up-more')));
  } else {
    const pv = await p.evaluate(() => ({ h: document.querySelector('#listing-preview h2')?.textContent, cur: document.querySelector('#up-list li .row')?.getAttribute('aria-current'), btn: document.querySelector('#listing-preview .src-btn')?.textContent }));
    ok(`${w} 오른쪽 칸에 고른 줄`, pv.h === '초격차 스타트업 프로젝트' && pv.cur === 'true' && /원문/.test(pv.btn), pv);
    await p.click('#up-list li:nth-child(2) button.row');
    ok(`${w} 다른 줄 누르면 칸이 바뀜`, (await p.textContent('#listing-preview h2')) === (await p.textContent('#up-list li:nth-child(2) b')));
    await shot(p, `${w}-3미리보기`);
  }
  ok(`${w} 누른 뒤 0.1초 안 반영`, dt < 1000, `${dt}ms(누르기 포함)`);
  // 4. 지역 창: 경남 → 경남과 전국 124
  await p.click('#up-reg'); await p.waitForSelector('#up-sheet:not([hidden])');
  await p.click('#up-sheet-grid button:text-is("경남")');
  ok(`${w} 창 단추 글`, (await p.textContent('#up-sheet-go')) === '경남과 전국 124건 보기', await p.textContent('#up-sheet-go'));
  await shot(p, `${w}-4지역창`);
  await p.keyboard.press('Escape'); ok(`${w} Esc로 닫힘`, await p.$eval('#up-sheet', (x) => x.hidden));
  await p.click('#up-reg'); await p.click('#up-sheet-grid button:text-is("경남")');
  await p.mouse.click(w / 2, 20); ok(`${w} 바깥 누르면 닫힘(고른 것은 안 바뀜)`, (await p.$eval('#up-sheet', (x) => x.hidden)) && (await p.textContent('#up-sub')).startsWith('2027'));
  await p.click('#up-reg'); await p.click('#up-sheet-grid button:text-is("경남")'); await p.click('#up-sheet-go'); await p.waitForTimeout(200);
  ok(`${w} 경남 고른 뒤`, (await p.textContent('#up-sub')) === '경남과 전국 사업 124건' && (await p.$$eval('#up-list li', (x) => x.length)) === 124 && p.url().includes('reg=%EA%B2%BD%EB%82%A8'), [await p.textContent('#up-sub'), p.url()]);
  await shot(p, `${w}-5경남`);
  await p.click('#up-type'); await p.click('#up-sheet-grid button:text-is("사업화")'); const tl = await p.textContent('#up-sheet-go'); await p.click('#up-sheet-go'); await p.waitForTimeout(200);
  ok(`${w} 갈래 사업화 겹쳐 거르기`, (await p.$$eval('#up-list li', (x) => x.length)) === Number(tl.match(/([\d,]+)건/)[1].replace(',', '')), [tl, await p.textContent('#up-sub')]);
  // 5. 뒤로 오면 그대로
  if (w < 800) { await p.click('#up-list li button.row'); }
  await p.evaluate(() => scrollTo(0, 600)); await p.waitForTimeout(300);
  const before = await p.evaluate(() => ({ y: Math.round(scrollY), url: location.search }));
  await p.goto(`${base}/about/`); await p.goBack(); await settle(p); await p.waitForTimeout(500);
  const after = await p.evaluate(() => ({ y: Math.round(scrollY), url: location.search, open: document.querySelectorAll('#up-list .up-more').length, sub: document.getElementById('up-sub').textContent }));
  ok(`${w} 뒤로 와도 거르기·자리${w < 800 ? '·펼침' : ''} 그대로`, after.url === before.url && Math.abs(after.y - before.y) < 4 && (w >= 800 || after.open === 1), { before, after });
  // 6. 찾은 말
  await p.goto(`${base}/soon/?q=${encodeURIComponent('모두의 창업')}`); await p.waitForFunction(() => document.getElementById('up-sub').textContent.startsWith('‘'));
  ok(`${w} 찾은 말 모두의 창업`, (await p.textContent('#up-sub')) === '‘모두의 창업’ 2건' && !(await p.$eval('#up-q', (x) => x.hidden)), await p.textContent('#up-sub'));
  await shot(p, `${w}-6찾은말`);
  await p.click('#up-q'); await p.waitForTimeout(100); ok(`${w} 찾은 말 칩 ✕ → 전체`, (await p.textContent('#up-sub')).endsWith('389건'));
  await p.goto(`${base}/soon/?q=${encodeURIComponent('웹툰')}`); await p.waitForSelector('#up-empty:not([hidden])');
  const em = await p.evaluate(() => ({ t: document.getElementById('up-empty-line').textContent, href: document.getElementById('up-empty-go').getAttribute('href') }));
  ok(`${w} 결과 0 글과 찾기로 가기`, em.t === '‘웹툰’이 들어간 곧 열릴 사업이 없어요.' && em.href === '/find/?q=%EC%9B%B9%ED%88%B0', em);
  await shot(p, `${w}-7결과없음`);
  // 7. 첫 화면 넷째 칩
  await p.goto(`${base}/`); await p.waitForTimeout(600);
  const q = await p.evaluate(() => { const n = document.querySelector('.home-quick'); const cs = [...n.querySelectorAll('a.chip')]; const last = cs.at(-1).getBoundingClientRect(); return { names: cs.map((c) => c.textContent), right: Math.round(last.right), vw: innerWidth }; });
  ok(`${w} 첫 화면 빠른 길 넷째 칩${w < 800 ? '이 화면 안' : ''}`, q.names.at(-1) === '곧 열릴 공고' && q.right <= q.vw, q);
  await shot(p, `${w}-8첫화면`);
  // 8. 찾기: 지원사업 칩 → 곧 열림 줄
  await p.waitForSelector('#list-wrap:not(.wait)'); await p.click('[data-chip="support"]'); await p.waitForTimeout(200);
  const sup = await p.evaluate(() => { const a = document.getElementById('up-sup'); const s = document.getElementById('soon-row'); return { shown: !a.hidden, text: a.textContent, gap: s.hidden ? null : Math.round(a.getBoundingClientRect().top - s.getBoundingClientRect().bottom), h: Math.round(a.getBoundingClientRect().height) }; });
  ok(`${w} 지원사업 칩 → 곧 열림 줄(곧 마감 줄 4 아래, 56 높이)`, sup.shown && /곧 열림2027년에 열릴 창업 지원사업 389건/.test(sup.text) && (sup.gap === null || sup.gap === 4) && sup.h === 56, sup);
  await shot(p, `${w}-9지원사업탭`);
  await p.click('[data-chip="all"]'); ok(`${w} 전체 칩이면 곧 열림 줄 숨김`, await p.$eval('#up-sup', (x) => x.hidden));
  // 9. 찾기 줄
  await p.goto(`${base}/find/?q=${encodeURIComponent('모두의 창업')}`); await p.waitForSelector('#list-wrap:not(.wait)'); await p.waitForTimeout(300);
  const fl = await p.evaluate(() => { const a = document.getElementById('up-find'); return { shown: !a.hidden, text: a.textContent, href: a.getAttribute('href'), before: a.nextElementSibling?.id }; });
  ok(`${w} 찾기 모두의 창업 → 곧 열릴 공고에도 2건`, fl.shown && fl.text.includes('곧 열릴 공고에도 2건 있어요') && fl.before === 'list-wrap' && fl.href === '/soon/?q=%EB%AA%A8%EB%91%90%EC%9D%98%20%EC%B0%BD%EC%97%85', fl);
  await shot(p, `${w}-10찾기줄`);
  await p.click('#up-find'); await p.waitForURL(/\/soon\/\?q=/); await p.waitForFunction(() => document.getElementById('up-sub').textContent.startsWith('‘'));
  ok(`${w} 찾기 줄 누르면 곧 열릴 쪽 찾은 말`, (await p.textContent('#up-sub')) === '‘모두의 창업’ 2건');
  await p.goto(`${base}/find/?q=${encodeURIComponent('창업보육센터 입주')}`); await p.waitForSelector('#list-wrap:not(.wait)'); await p.waitForTimeout(400);
  const fe = await p.evaluate(() => ({ n: document.getElementById('count').textContent, shown: !document.getElementById('up-find').hidden, inEmpty: !!document.querySelector('#empty #up-find'), t: document.getElementById('up-find').textContent }));
  ok(`${w} 찾기 줄 자리(결과 ${fe.n}건)`, fe.shown && (fe.n === '0') === fe.inEmpty, fe);
  await p.goto(`${base}/find/?q=${encodeURIComponent('웹툰')}`); await p.waitForSelector('#list-wrap:not(.wait)'); await p.waitForTimeout(400);
  ok(`${w} 곧 열릴 사업에 없는 말이면 찾기 줄 없음`, await p.$eval('#up-find', (x) => x.hidden));
  await ctx.close();
}
// 375·360·320 첫 화면 칩 줄
for (const w of [375, 360, 320]) {
  const { ctx, p } = await page(w); await p.goto(`${base}/`); await p.waitForTimeout(300);
  const q = await p.evaluate(() => { const cs = [...document.querySelectorAll('.home-quick a.chip')]; return { right: Math.round(cs.at(-1).getBoundingClientRect().right), vw: innerWidth, y: [...new Set(cs.map((c) => Math.round(c.getBoundingClientRect().top)))].length }; });
  ok(`${w} 첫 화면 칩 넷 ${w >= 360 ? '화면 안' : '한 줄(옆으로 밀림 허용)'}`, q.y === 1 && (w < 360 || q.right <= q.vw), q);
  await shot(p, `${w}-첫화면`); await ctx.close();
}
await b.close(); server?.close();
const bad = res.checks.filter((c) => !c.pass);
console.log(`${res.engine} ${THEME}: ${res.checks.length - bad.length}/${res.checks.length} 맞음`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(res, null, 1));
process.exit(bad.length ? 1 : 0);
