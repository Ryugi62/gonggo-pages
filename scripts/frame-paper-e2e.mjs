// 사용: node scripts/frame-paper-e2e.mjs [그림 폴더] [주소] — §126 준비 화면을 크롬과 사파리 엔진, 폰과 PC, 흰과 검은 테마에서 눌러 본다. 주소가 없으면 dist를 띄운다. 초안 서버는 가짜라 횟수를 쓰지 않는다.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd(), OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const pw = createRequire(import.meta.url)(process.env.PW ?? '/Users/ryugi62/Library/Python/3.9/lib/python/site-packages/playwright/driver/package');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let base = process.argv[3], server;
if (!base) {
  server = createServer((q, r) => { let f = join(R, 'dist', decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
}
const G = process.env.G ?? 'g-3994405b';
const body = (a) => `- 쓸 것: ${a} 어떻게 맞닿아 있는지 논리적으로 적어요.\n- 넣을 근거: 비슷한 기존 사례 3개와 다른 점 비교표\n- 예시 문장: [내 경험]을 바탕으로 핵심 자원인 곶감과 자전거 문화를 현대적으로 재해석하여 축제의 정체성을 확립하는 과정을 보여 줄게요.`;
const heads = ['주제 적합성', '창의성', '실현 가능성', '완성도'];
const made = { ok: true, slug: G, preview: { heading: heads[0], text: '가', truncated: false }, headings: heads, sections: heads.map((h) => ({ heading: h, body: body(h) })) };
const stop = (reason) => ({ fallback: true, reason });
// 이름, 저장된 초안, 누른 뒤의 답(undefined면 안 끝남)
const STATES = { 없음: [stop('not_made')], 만드는중: [stop('not_made'), null], 실패: [stop('not_made'), stop('rejected')], 다씀: [stop('not_made'), stop('person_cap')], 만듦: [stop('not_made'), made], 초안: [made] };
const jobs = [];
for (const e of ['chromium', 'webkit']) for (const [w, h] of [[390, 844], [1280, 800]]) for (const dark of [0, 1]) for (const s of Object.keys(STATES)) jobs.push([e, w, h, dark, s]);
for (const e of ['chromium', 'webkit']) { jobs.push([e, 320, 640, 0, '초안'], [e, 1280, 480, 0, '초안'], [e, 1000, 800, 0, '폭바꿈'], [e, 1280, 840, 0, `펼침`], [e, 1280, 680, 0, '펼침'], [e, 1280, 800, 0, '없는공고'], [e, 390, 844, 1, '없는공고'], [e, 1280, 800, 0, '받는중']); }
const B = { chromium: await pw.chromium.launch(), webkit: await pw.webkit.launch() };
let n = 0, bad = 0;
const run = async ([e, w, h, dark, tag]) => {
  const ok = (t, v, m = '') => { n++; if (!v) { bad++; console.log('안 됨', e, w, dark ? '검은' : '흰', tag, '|', t, JSON.stringify(m)); } };
  const x = await B[e].newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light' }), p = await x.newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', (q) => ok('오류', false, q.message));
  const [saved, reply] = STATES[tag] ?? STATES.초안, pc = w >= 900;
  await p.route('**/api/team/**', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: saved }) : reply ? r.fulfill({ json: reply }) : undefined));
  if (tag === '받는중') await p.route('**/start/pool.json', () => undefined);
  const vis = (s) => p.locator(s).isVisible(), box = (s) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, b: r.bottom }; }, s);
  try {
    await p.goto(`${base}/start/frame/?g=${tag === '없는공고' ? 'nope-00000000' : G}`, { waitUntil: 'domcontentloaded' });
    if (tag === '없는공고') { await p.waitForSelector('#missing:not([hidden])'); ok('종이 없음', !(await vis('#sheet'))); ok('버튼', await vis('#missing-bar a')); }
    else if (tag === '받는중') { await p.waitForTimeout(400); const a = await box('#paper'); ok('회색 줄', await vis('#skeleton') && !(await vis('#bar'))); ok('종이 폭', Math.round(a.w) === 708, a.w); }
    else {
      await p.waitForSelector('#bar:not([hidden])');
      const before = await p.evaluate(() => [...document.querySelectorAll('#items .part')].map((q) => Math.round(q.getBoundingClientRect().top + scrollY)));
      if (reply !== undefined) { await p.click('#draft-make'); await p.waitForTimeout(tag === '만드는중' ? 700 : 300); }
      const A = tag === '초안' || tag === '만듦' || tag === '폭바꿈' || tag === '펼침', want = A ? ['초안 복사하기'] : tag === '다씀' ? ['틀 복사하기'] : [{ 없음: 'AI 초안 만들기', 만드는중: '초안을 쓰는 중이에요', 실패: '다시 만들기' }[tag], '틀 복사하기'];
      const btn = await p.evaluate(() => [...document.querySelectorAll('#bar-acts button')].filter((q) => q.offsetHeight).map((q) => q.innerText.trim()));
      ok('단추', JSON.stringify(btn) === JSON.stringify(want), btn);
      ok('항목 넷', (await p.locator('#items .part').count()) === 4);
      ok('빈칸 형광', (await p.locator('.lead mark').count()) === (A ? 4 : 0));
      ok('AI 표시', (await vis('#say-ai')) === A);
      ok('까닭 빨강은 실패만', (await p.locator('#nogw.bad').count()) === (tag === '실패' ? 1 : 0));
      ok('옆 넘침', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      ok('평가항목 한 벌', (await p.locator('#quote').count()) === 1 && (await vis('#kit')));
      ok('자리', await p.evaluate((q) => !!document.getElementById('kit').closest(q), pc ? '#side' : '#paper'));
      ok('상태 말은 안 보임', !/초안이에요|준비 틀이에요/.test(await p.evaluate(() => { const c = document.getElementById('title').cloneNode(true); c.querySelector('.f-ts')?.remove(); return c.textContent; })) && (await p.locator('#title .f-ts').count()) === 1);
      if (tag === '만드는중') ok('나머지 안 움직임', JSON.stringify(before) === JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#items .part')].map((q) => Math.round(q.getBoundingClientRect().top + scrollY)))), before);
      if (tag === '만듦') ok('초점은 이름', await p.evaluate(() => document.activeElement?.id === 'title' && scrollY === 0));
      const bg = await p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.getElementById('paper')).backgroundColor, getComputedStyle(document.getElementById('kit')).backgroundColor]);
      if (dark) ok('진한 검은 바탕', bg[0] === 'rgb(8, 8, 10)' && bg[2] === 'rgb(21, 21, 25)' && (!pc || bg[1] === 'rgb(21, 21, 25)'), bg);
      if (pc && w === 1280) { const a = await box('#paper'), s = await box('#side'); ok('종이와 오른쪽 칸', Math.round(a.w) === 708 && Math.round(s.w) === 320 && Math.round(s.l - a.l - a.w) === 32, [a, s]); }
      if (!pc) { const b = await box('#bar'), a = await box('#paper'); ok('폰 단추 고정, 종이 끝까지', Math.round(b.b) === h && a.l === 0 && a.w === w, [a, b]); }
      if (OUT && w !== 1000) { const f = `${OUT}/${e}-${w}x${h}-${dark ? '검은' : '흰'}-${tag}`; await p.screenshot({ path: `${f}.png` }); if (e === 'chromium') await p.screenshot({ path: `${f}-전체.png`, fullPage: true }); }
      // 누르기
      const h0 = (await box('#quote')).h; ok('더 보기 있음', await vis('#quote-more'));
      if (tag === '펼침') {
        await p.evaluate(() => scrollTo(0, 420)); await p.waitForTimeout(150); const t0 = (await box('#side')).t;
        await p.click('#quote-more'); await p.waitForTimeout(150); const s1 = await box('#side');
        ok('펼쳐도 안 튐', Math.abs(s1.t - t0) < 2, [t0, s1.t]);
        if (s1.h + 48 > h) { await p.evaluate(() => scrollBy(0, 500)); await p.waitForTimeout(150); ok('끝까지 보임', (await box('#links')).b <= h, await box('#links')); }
        await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200); ok('위로 오면 제자리', Math.abs((await box('#side')).t - (await box('#paper')).t) < 2, [await box('#side'), await box('#paper')]);
        await p.click('#quote-more'); await p.evaluate(() => scrollTo(0, 420)); await p.waitForTimeout(150); if (h === 680) { ok(`긴 칸은 문서와 함께 이동`, (await box(`#side`)).t < 0); await p.evaluate(() => scrollBy(0, 500)); await p.waitForTimeout(150); ok(`접은 뒤 끝 링크도 보임`, (await box(`#links`)).b <= h); } else ok('접으면 다시 따라옴', Math.abs((await box('#side')).t - 24) < 2, await box('#side'));
      } else { await p.click('#quote-more'); ok('더 보기', (await box('#quote')).h > h0 && (await p.innerText('#quote-more')) === '접기'); }
      if (tag === '폭바꿈') {
        for (const v of [899, 900, 899, 900, 390, 1280]) { await p.setViewportSize({ width: v, height: 800 }); await p.waitForTimeout(120); ok(`폭 ${v}`, await p.evaluate((q) => !!document.getElementById('kit').closest(q) && document.documentElement.scrollWidth <= innerWidth, v >= 900 ? '#side' : '#paper') && (await p.innerText('#quote-more')) === '접기'); }
      }
      await p.click('#more-sum'); ok('목차와 점검표', await vis('#checks'));
      const c = p.locator('#checks input').first(); await c.click(); ok('점검', await c.isChecked());
      await p.locator('a.to-editor:visible').waitFor().catch(() => {});   // 이 줄은 쪽이 다 열린 뒤에 나온다
      ok('링크 셋', (await p.locator('#links a:visible').count()) === 3, await p.locator('#links').innerText());
      const last = p.locator('#body-next'); await last.scrollIntoViewIfNeeded(); await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(80);
      if (!pc) ok('끝 링크가 단추에 안 가림', (await box('#body-next')).b <= (await box('#bar')).t, [await box('#body-next'), await box('#bar')]);
      if (tag !== '만드는중') { await p.locator('#bar-acts button:visible').last().click(); await p.waitForSelector('#toast:not([hidden])'); ok('복사 알림', /복사/.test(await p.innerText('#toast')), await p.innerText('#toast')); }
    }
    if (OUT && /없는공고|받는중/.test(tag) && e === 'chromium') await p.screenshot({ path: `${OUT}/${tag}-${w}.png` });
  } catch (q) { ok('끝까지', false, q.message.split('\n').slice(0, 2).join(' ')); }
  await x.close();
};
await Promise.all(Array.from({ length: 6 }, async () => { let j; while ((j = jobs.shift())) await run(j); }));
await B.chromium.close(); await B.webkit.close(); server?.close();
console.log(`확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
