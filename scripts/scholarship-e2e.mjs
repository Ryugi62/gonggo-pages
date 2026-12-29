// SPEC §77 눌러 보기 — 사용: node scripts/scholarship-e2e.mjs [그림 폴더] [주소]. 열린 장학 공고마다 단추와 요건 검토, 준비 화면.
// 주소가 없으면 dist를 띄운다. 쓰기 요청과 기록(/intent/)은 막아 초안을 만들지 않고 숫자도 늘지 않는다.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd(), OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(R + '/package.json')('playwright-core');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let base = process.argv[3], server;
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
const prep = JSON.parse(readFileSync('data/prep.json', 'utf8')), kit = JSON.parse(readFileSync('data/kit.json', 'utf8'));
const ESSAY = /자기\s*소개\s*서|자소서|에세이|계획서|지원\s*동기|글로\s*답/;
// dist에는 초안 서버가 없어 서버와 같은 판정으로 답한다. 실제 주소면 진짜 서버에 묻는다(여는 물음은 저장된 초안만 찾고 새로 만들지 않는다)
const { draftGate } = process.argv[3] ? {} : await import('@gonggokok/core');
const input = process.argv[3] ? {} : JSON.parse(readFileSync('dist/app-data/draft-input.json', 'utf8'));
const gateOf = (q) => { const x = input[q.method() === 'POST' ? q.postDataJSON().slug : new URL(q.url()).searchParams.get('s')]; return x ? draftGate(x.l, x) ?? 'not_made' : 'unknown_slug'; };
let n = 0, bad = 0;
const ok = (w, c, more = '') => { n++; if (!c) { bad++; console.log('안 됨', w, more); } };
for (const [size, opt] of [['폰', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['PC', { viewport: { width: 1280, height: 800 } }]]) {
  const c = await b.newContext({ ...opt, locale: 'ko-KR' }), p = await c.newPage(); p.setDefaultTimeout(10000);
  p.on('pageerror', (x) => ok('스크립트 오류', false, x.message));
  await c.route('**/*', (r) => { const q = r.request(), u = q.url(); return u.includes('/intent/') ? r.fulfill({ status: 204 }) : !process.argv[3] && u.includes('/api/') ? r.fulfill({ json: { fallback: 'frame', reason: gateOf(q) } }) : q.method() === 'GET' ? r.continue() : r.abort(); });
  await p.goto(`${base}/c/scholarship/`);
  const slugs = [...new Set(await p.$$eval('a[href^="/g/"]', (a) => a.map((x) => x.getAttribute('href').split('/')[2])))];
  for (const s of slugs) {
    const w = `${size} ${s}`, essay = ESSAY.test(prep[s]?.deliverable ?? '') && !kit[s]?.aiBanQuote;
    await p.goto(`${base}/g/${s}/`); await p.waitForTimeout(150);
    const cta = await p.locator('.cta-bar a.cta').innerText(), review = p.locator('#acts-rows .row', { hasText: '요건 검토' });
    ok(`${w} 큰 단추`, essay ? /초안 (?:만들기|보기)/.test(cta) : /준비 시작하기/.test(cta), cta);
    ok(`${w} 요건 검토 줄`, (await review.count() > 0) === !essay);
    if (OUT && size === '폰') await p.screenshot({ path: join(OUT, `${s}-1.png`), fullPage: true });
    if (!essay) {
      await review.click(); await p.waitForURL(/\/start\/draft\//); await p.locator('#rv-list li').first().waitFor();
      const t = await p.locator('#review').innerText(); ok(`${w} 요건에 자격과 제출물`, /자격/.test(t) && /제출물/.test(t), t.slice(0, 200));
      ok(`${w} 초안 칸 없음`, !(await p.locator('#edit').isVisible()));
      if (OUT) await p.screenshot({ path: join(OUT, `${s}-2-${size}.png`), fullPage: true });
      await p.goBack();
    }
    await p.locator('.cta-bar a.cta').click(); await p.waitForURL(/\/start\/frame\//); await p.waitForTimeout(500);
    const f = await p.locator('main').innerText();
    if (!essay && !kit[s]?.aiBanQuote) ok(`${w} 준비 화면에 없는 말`, /제출 서류/.test(f) && !/학업 계획 구체성|성장 사례|초안 만들기/.test(f), f.slice(0, 300));
    if (essay) ok(`${w} 준비 화면 목차가 양식 칸`, !/학업 계획 구체성|성장 사례|자격 적합성/.test(f), f.slice(0, 300)); // 12/24 검수 r1: 혜안 양식과 목차가 달랐다
    if (essay) ok(`${w} 준비 화면에서 초안`, /AI 초안 만들기|만드는 중|다시 만들기/.test(f) || (await p.locator('#draft-cta').isVisible()), f.slice(0, 200));
    if (OUT) await p.screenshot({ path: join(OUT, `${s}-3-${size}.png`), fullPage: true });
  }
  console.log(size, slugs.length, '쪽'); await c.close();
}
await b.close(); server?.close(); console.log(`확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
