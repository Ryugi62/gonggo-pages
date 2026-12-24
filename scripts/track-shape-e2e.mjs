// SPEC §71 눌러 보기 — 부문 이름이 붙은 목록·상세·찾기·저장·준비 정보 줄, 대회 없는 PC 준비 화면, 한도 글 정렬, 복사 알림 자리.
// 사용: node scripts/track-shape-e2e.mjs [그림 폴더] [주소] — 주소가 없으면 dist를 띄운다. 초안 서버는 대역, 밖으로 보내는 요청은 막는다.
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium, webkit } from 'playwright-core';
const OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let base = process.argv[3]?.replace(/\/$/, ''), server;
if (!base) {
  server = createServer((q, r) => {
    let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', T[extname(f)] ?? 'application/octet-stream'); r.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
}
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), dirs = readdirSync(P);
const e = dirs.filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const cr = await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') });
const wkDir = dirs.filter((x) => x.startsWith('webkit-')).sort().at(-1);
const wk = wkDir ? await webkit.launch({ executablePath: join(P, wkDir, 'pw_run.sh') }).catch(() => null) : null;
if (!wk) console.log('사파리 엔진 못 띄움');

// 날짜는 12/23 아침으로 묶고, 넘기는 것은 1/9
const KOAI = 'koai-2027-0526024d', AEL = 'g-08d518bb', G = 'g-84fd5de3';
const L1 = '고등부 2027년 1월 8일(금), 중등부 1월 24일(일) 마감', J = '중등부 2027년 1월 24일(일)', J9 = /중등부 (2027년 )?1월 24일\(일\) 마감/;
const phone = (w, h) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), pc = (w, h = 800) => ({ viewport: { width: w, height: h } });
let n = 0, bad = 0;
const box = (p, q) => p.evaluate((s) => {
  const x = [...document.querySelectorAll(s)].find((y) => y.getClientRects().length); if (!x) return null;
  const r = x.getBoundingClientRect();
  return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, c: (r.left + r.right) / 2, text: x.innerText.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim(), align: getComputedStyle(x).textAlign };
}, q);

async function run([nm, opt, colorScheme, br]) {
  const ok = (w, c, more = '') => { n++; if (!c) { bad++; console.log('안 됨', nm, colorScheme, w, JSON.stringify(more)); } };
  const W = opt.viewport.width, H = opt.viewport.height, wide = W >= 900, near = (a, b, d = 1) => Math.abs(a - b) <= d;
  const c = await br.newContext({ ...opt, colorScheme }), p = await c.newPage(); p.setDefaultTimeout(12000);
  const errs = []; p.on('pageerror', (x) => errs.push(x.message));
  await p.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { if (window.__block) throw new Error('막힘'); } } }); });
  let cut = false;
  await p.route('**/*', (r) => {
    const q = r.request();
    if (q.url().includes('/api/team/')) return r.fulfill({ json: { fallback: 'frame', reason: 'not_made' } });
    if (cut && q.url().includes('/start/pool.json')) return r.abort();
    return q.method() === 'GET' && !q.url().includes('/intent/') && (q.url().startsWith(base) || q.resourceType() === 'image') ? r.continue() : r.abort();   // 방문 기록은 남기지 않는다
  });
  const day = (s) => p.clock.setFixedTime(new Date(`${s}T09:00:00+09:00`));
  const go = async (u, s) => { await p.goto(base + u, { waitUntil: 'load' }); await p.waitForSelector(s); await p.waitForTimeout(250); ok(`${u} 옆 밀림`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); };
  const shot = (t) => OUT && p.screenshot({ path: `${OUT}/${nm}-${colorScheme}-${t}.png` });
  const row = (s) => p.evaluate((x) => { const a = document.querySelector(`a.row[href^="/g/${x}/"]`); a?.scrollIntoView({ block: 'center' }); return a?.querySelector('.rt > span')?.textContent.replace(/\u2060/g, '').replace(/\s+/g, ' ') ?? null; }, s);
  try {
    // 목록
    await day('2026-12-23'); await go('/c/contest/', 'li:not([hidden]) > a.row');
    let s = await row(KOAI); ok('목록', s?.includes(L1), s); await shot('1목록');
    await day('2027-01-09'); await go('/c/contest/', 'li:not([hidden]) > a.row'); s = await row(KOAI); ok('목록 1/9', J9.test(s ?? '') && !s.includes('고등부'), s);
    // 상세
    await day('2026-12-23'); await go(`/g/${KOAI}/`, '#fit');
    const first = await box(p, '[data-when]'), t1 = (await p.locator('.trk:visible').allTextContents()).map((y) => y.replace(/\u2060/g, '').replace(/\s+/g, ' ')), r1 = await box(p, '.trk');
    ok('상세 첫 줄', first.text === '고등부 2027년 1월 8일(금)', first);
    ok('상세 둘째 줄', t1.join() === '중등부 1월 24일(일)까지' && near(r1.l, first.l) && r1.h === 24 && r1.t >= first.b - 4 && r1.b <= H, [t1, r1, first]);
    await shot('2상세');
    await go(`/g/${AEL}/`, '#fit'); ok('다섯 부문 모두', (await p.locator('.trk:visible').count()) === 4, await p.locator('.trk').allTextContents()); ok('남은 날이 안 갈라짐', (await box(p, '.dn')).h <= 30, await box(p, '.dn')); await shot('2상세-다섯');
    await day('2027-01-09'); await go(`/g/${KOAI}/`, '#fit'); ok('상세 1/9', (await box(p, '[data-when]')).text === J && !(await p.locator('.trk:visible').count()), await box(p, '.iv[data-tracks]'));
    await day('2027-01-25'); await go(`/g/${KOAI}/`, '#fit'); ok('다 지남', !(await p.locator('.trk:visible').count()) && (await box(p, '.iv[data-tracks]')).text.includes('마감됐어요'), await box(p, '.iv[data-tracks]'));
    // 찾기, 저장 목록, 이어서 하기, 준비 정보 줄
    for (const [dt, want] of [['2026-12-23', L1], ['2027-01-09', J9]]) {
      const hit = (x) => (typeof want === 'string' ? !!x?.includes(want) : want.test(x ?? '') && !x.includes('고등부')), now = dt < '2027';
      await day(dt);
      await go('/find/?q=' + encodeURIComponent('올림피아드'), `a.row[href^="/g/${KOAI}/"]`); await p.waitForTimeout(400); s = await row(KOAI); ok(`찾기 ${dt}`, hit(s), s); if (now) await shot('3찾기');
      await p.evaluate(([k, x]) => localStorage.setItem(k, JSON.stringify([x])), ['gk_saved', KOAI]);
      await go('/me/', `#saved-list a.row[href^="/g/${KOAI}/"]`); s = await row(KOAI); ok(`저장 목록 ${dt}`, hit(s), s); if (now) await shot('4저장');
      await p.goto(base + '/'); await p.waitForSelector('#cont-list a.row', { state: 'attached' }); s = await p.locator('#cont-list a.row').first().textContent();   // 폰에서는 숨은 묶음이라 글만 본다
      s = s.replace(/\u2060/g, '').replace(/\s+/g, ' '); ok(`이어서 하기 ${dt}`, hit(s), s);
      await p.evaluate(() => localStorage.clear());
      await go(`/start/frame/?g=${KOAI}`, '#body-info:not([hidden])'); s = (await box(p, '.prep-info')).text;
      ok(`점검표 ${dt}`, (await p.locator('#checks').textContent()).includes(now ? '마감: 고등부 2027-01-08' : '마감: 중등부 2027-01-24'));
      ok(`준비 정보 줄 ${dt}`, s.includes(now ? '고등부 2027년 1월 8일(금) 마감' : '중등부 1월 24일(일) 마감'), s);
    }
    // 대회 없는 준비 화면
    await day('2026-12-23');
    const empty = async (u, st, bar, tag) => {
      await go(u, `${st}:not([hidden])`); const g = await box(p, `${st} img`), h = await box(p, `${st} h2`), b = await box(p, bar), last = await box(p, `${st} .sub`) ?? h;
      if (wide) ok(`${tag} 가운데 한 줄`, [g, h, b].every((x) => near(x.c, W / 2)) && near(b.w, 340) && near(b.h, 56) && near(b.t - last.b, 40), [g, h, b, last]);
      else ok(`${tag} 폰 그대로`, near(g.c, W / 2) && !!b, [g, b]);
      await shot(`5${tag}`);
    };
    await empty('/start/frame/', '#no-answers', '#no-answers-bar .cta', '고른대회없음');
    await empty('/start/frame/?g=not-here-0000', '#missing', '#missing-bar .cta', '없는대회');
    cut = true; await empty(`/start/frame/?g=${G}`, '#err', '#retry', '불러오기실패'); cut = false;
    // 한도 글과 복사 알림
    await go(`/g/${G}/`, '#cta-note'); let x = await box(p, '#cta-note'), y = await box(p, wide ? '.acts .cta' : '.cta-row'); ok('상세 한도 가운데', x.align === 'center' && near(x.c, y.c), [x, y]); await shot('6상세한도');
    await go(`/start/frame/?g=${G}`, '#bar:not([hidden])'); x = await box(p, '#nogw'); y = await box(p, '#bar-acts'); ok('준비 한도 가운데', x.align === 'center' && near(x.c, y.c), [x, y]);
    await p.click('#copy-md'); await p.waitForTimeout(120);
    let t = await box(p, '#toast'); const btn = await box(p, '#copy-md'), bar = await box(p, '#bar');
    if (wide) ok('알림 버튼 아래 8', near(t.t - btn.b, 8) && near(t.l, btn.l) && near(t.w, btn.w) && near(t.h, 36) && t.text === '틀을 복사했어요', [t, btn]);
    else ok('알림 바 위 8', near(bar.t - t.b, 8) && t.text.includes('이제 문서에'), [t, bar]);
    await shot('7알림');
    await p.evaluate(() => { window.__block = true; document.execCommand = () => false; }); await p.click('#copy-md'); await p.waitForTimeout(120); t = await box(p, '#toast');
    ok('복사 실패 글', wide ? t.text.includes('끌어서') && near(t.h, 48) && bar.b - t.b >= 12 && near(t.w, btn.w) : t.text.includes('길게 눌러'), t); await shot('8복사실패');
    await p.evaluate(() => { window.__block = false; }); await p.click('#more-sum'); await p.locator('#copy-ai').scrollIntoViewIfNeeded(); await p.click('#copy-ai'); await p.waitForTimeout(120);
    t = await box(p, '#toast'); const ai = await box(p, '#copy-ai'), stuck = (a, b) => near(a.t - b.b, 8) || near(b.t - a.b, 8);
    if (wide) {
      ok('AI 점검 알림', near(t.l, ai.l) && t.w <= 420 && stuck(t, ai) && t.b <= H, [t, ai]); await shot('9AI점검');
      await p.mouse.wheel(0, -120); await p.waitForTimeout(150); const t2 = await box(p, '#toast'), a2 = await box(p, '#copy-ai'); ok('스크롤하면 따라감', !!t2 && stuck(t2, a2), [t2, a2]);
    } else ok('AI 점검 폰 바 위', near(bar.t - t.b, 8), t);
    await p.waitForTimeout(3300); ok('알림 사라짐', await p.locator('#toast').isHidden());
    ok('오류 없음', !errs.length, errs);
  } catch (x) { ok('끝까지', false, x.message.split('\n').slice(0, 5)); await shot('멈춤'); }
  await c.close();
}
const list = [['폰390', phone(390, 844), 'light', cr], ['폰390', phone(390, 844), 'dark', cr], ['폰320', phone(320, 568), 'light', cr], ['PC1280', pc(1280), 'light', cr], ['PC1280', pc(1280), 'dark', cr], ['PC900', pc(900), 'light', cr]];
if (wk) list.push(['사파리390', phone(390, 664), 'light', wk], ['사파리1280', pc(1280), 'light', wk]);
await Promise.all(list.map(run));
await cr.close(); await wk?.close(); server?.close();
console.log(`확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
