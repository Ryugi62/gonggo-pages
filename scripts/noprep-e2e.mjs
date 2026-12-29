// 12/25 글을 받지 않는 공고의 준비 화면 눌러 보기 — 사용: node scripts/noprep-e2e.mjs [그림 폴더] [주소].
// 주소가 없으면 dist를 띄우고, 초안 서버는 429·500·끊김으로 답한다(화면이 스스로 가려야 한다). 쓰기 요청은 막는다.
// 볼 것: 제목 아래 한 줄, 누르는 글자 요건 검토(쓰던 초안이 있어도), 누르면 요건 검토 화면, AI 초안 만들기 없음, 바 옆 한 줄, 복사 알림, 한 줄과 옆 밀림.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd(), OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(R + '/package.json')('playwright-core');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
let base = process.argv[3], server;
const live = !!base;
if (!base) {
  server = createServer((q, r) => {
    let f = join(R, 'dist', decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
}
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), e = readdirSync(P).filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const b = await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') });
const { draftGate } = await import('@gonggokok/core');
const input = JSON.parse(readFileSync('dist/app-data/draft-input.json', 'utf8'));
const pool = new Set(JSON.parse(readFileSync('dist/start/pool.json', 'utf8')).map((r) => r[0]));
const gated = Object.entries(input).filter(([s, x]) => draftGate(x.l, x) === 'not_writing' && pool.has(s)).map(([s]) => s);
const REF = ['2027-1-1-9ab1cd72', '2026-6ab16c2a', '2027-ba1e7b79', '1-mom-dd4755c8'];   // 1-mom = 12/25 태교 지원사업(임신·출산·돌봄 복지)
const ALL = [...new Set([...REF, ...gated])];
let n = 0, bad = 0;
const ok = (w, c, more = '') => { n++; if (!c) { bad++; console.log('안 됨', w, more); } };
const oneLine = (p, sel) => p.locator(sel).evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size === 1; });   // 글자 줄 수(누르는 칸 높이 44는 상관없음)
const SIZES = [['폰390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['폰320', { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }], ['PC1280', { viewport: { width: 1280, height: 800 } }], ['PC900', { viewport: { width: 900, height: 800 } }]];
const FAILS = [['429', (r) => r.fulfill({ status: 429, json: { error: 'rate' } })], ['500', (r) => r.fulfill({ status: 500, body: 'x' })], ['끊김', (r) => r.abort()]];
for (const [size, opt] of SIZES) for (const scheme of ['light', 'dark']) {
  const full = size === '폰390' && scheme === 'light';   // 전체 공고는 한 크기에서, 나머지 크기와 테마는 본보기 셋
  const list = full ? ALL : REF;
  for (const [fname, fail] of (full ? FAILS : [FAILS[0]])) {
    const c = await b.newContext({ ...opt, colorScheme: scheme, locale: 'ko-KR', permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.setDefaultTimeout(10000);
    const errs = []; p.on('pageerror', (x) => errs.push(x.message));
    let asked = 0;
    await c.route('**/*', (r) => { const q = r.request(), u = q.url(); if (u.includes('/intent/')) return r.fulfill({ status: 204 }); if (u.includes('/api/')) { asked++; return live ? r.continue() : fail(r); } return q.method() === 'GET' ? r.continue() : r.abort(); });
    for (const s of (fname === '429' ? list : REF)) {
      const w = `${size} ${scheme} ${fname} ${s}`;
      asked = 0;
      await p.goto(`${base}/start/frame/?g=${s}`); await p.locator('#title-note').waitFor({ state: 'visible' });
      ok(`${w} 한 줄`, (await p.locator('#title-note').innerText()) === '자격과 제출 서류를 확인하는 공고예요', await p.locator('#title-note').innerText());
      const link = p.locator('#links a.to-editor');
      await link.waitFor({ state: 'visible' });
      ok(`${w} 누르는 글자`, (await link.innerText()).trim() === '요건 검토 ›', await link.innerText());
      ok(`${w} 만들기 단추 없음`, !(await p.locator('#draft-make').isVisible()) && !/AI 초안 만들기|하루 \d/.test(await p.locator('body').innerText()));
      ok(`${w} 바 옆 한 줄`, (await p.locator('#nogw').innerText()) === '신청하기 전에 하나씩 확인해 주세요', await p.locator('#nogw').innerText());
      ok(`${w} 서버 안 부름`, asked === 0, String(asked));
      ok(`${w} 초안 없다는 말 없음`, !/아직 초안이 없어/.test(await p.locator('body').innerText()));
      for (const sel of ['#title-note', '#links a.to-editor', '#nogw']) ok(`${w} ${sel} 한 줄`, await oneLine(p, sel));
      ok(`${w} 옆 밀림 없음`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (s === REF[0] && fname === '429') {
        await p.locator('#copy-md').click(); await p.locator('#toast').waitFor({ state: 'visible' });
        const tt = await p.locator('#toast').innerText(), tb = await p.locator('#toast').boundingBox();
        ok(`${w} 복사 알림`, tt === (size.startsWith('PC') ? '틀을 복사했어요' : '틀을 복사했어요 · 신청하기 전에 하나씩 확인해 보세요'), tt);   // PC는 버튼에 붙는 짧은 알림(앞 판과 같음)
        ok(`${w} 복사 알림 화면 안`, tb.x >= 0 && tb.x + tb.width <= opt.viewport.width, JSON.stringify(tb));
        if (OUT) await p.screenshot({ path: join(OUT, `${size}-${scheme}-${s}-알림.png`) });
        await p.locator('#toast').waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
      }
      if (OUT && fname === '429' && REF.includes(s)) await p.screenshot({ path: join(OUT, `${size}-${scheme}-${s}.png`), fullPage: true });
      if (REF.includes(s) && fname === '429') {
        await link.click(); await p.waitForURL(/\/start\/draft\//); await p.locator('#d-title').waitFor();
        await p.waitForFunction(() => /요건 검토/.test(document.getElementById('d-title')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {});
        ok(`${w} 열린 화면이 요건 검토`, /요건 검토$/.test((await p.locator('#d-title').innerText()).trim()), await p.locator('#d-title').innerText());
      }
    }
    // 이 기기에 쓰던 초안이 있어도 요건 검토
    if (fname === '429') {
      const seed = (s) => p.evaluate((s) => localStorage.setItem(`gk_draft:${s}`, JSON.stringify({ v: 1, slug: s, idea: '심어 둔 아이디어', sections: [{ heading: '가', body: '나' }], updatedAt: new Date().toISOString() })), s);
      await seed(REF[0]); await seed('2027-2-ddf6ffe8');   // 혜안에서 이어 쓰기가 나오면 심은 꼴이 맞다는 뜻
      const raw = await p.evaluate((s) => localStorage.getItem(`gk_draft:${s}`), REF[0]);
      await p.goto(`${base}/start/frame/?g=${REF[0]}`); const link = p.locator('#links a.to-editor'); await link.waitFor({ state: 'visible' });
      ok(`${size} ${scheme} 쓰던 초안이 있어도 요건 검토`, (await link.innerText()).trim() === '요건 검토 ›', `${await link.innerText()} ${raw?.slice(0, 40)}`);
      // 건드리지 않을 것: AI를 막은 공고와 초안을 만드는 공고
      await p.goto(`${base}/start/frame/?g=2027-19-aec2acfc`); await p.locator('#title-forbid').waitFor({ state: 'visible' });
      ok(`${size} ${scheme} 에몬스 금지 줄 그대로, 누르는 글자 없음`, !(await p.locator('#links a.to-editor').isVisible()) && !(await p.locator('#title-note').isVisible()));
      await p.goto(`${base}/start/frame/?g=2027-2-ddf6ffe8`); await p.waitForTimeout(800);
      ok(`${size} ${scheme} 혜안은 만들기 길 그대로`, (await p.locator('#draft-make').isVisible()) || (await p.locator('#draft-cta').isVisible()));
      const hl = p.locator('#links a.to-editor'); ok(`${size} ${scheme} 혜안 누르는 글자는 이어 쓰기(심은 초안이 읽힘)`, (await hl.isVisible()) && /내 초안 이어 쓰기/.test(await hl.innerText()), await hl.innerText().catch(() => ''));
      await p.evaluate(() => localStorage.clear());
    }
    ok(`${size} ${scheme} ${fname} 스크립트 오류 0`, errs.length === 0, errs.join(' | '));
    await c.close();
  }
  console.log(size, scheme, '끝');
}
await b.close(); server?.close(); console.log(`글 안 받는 공고 ${gated.length}쪽 · 확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
