// SPEC §72 눌러 보기 — 사용: node scripts/share-e2e.mjs [그림 폴더] [주소]. 공유, 캘린더 고르는 창, 앞줄 접기, 분야 묶음을 창 크기와 테마마다 동시에 본다.
// 주소가 없으면 dist를 띄운다. 기록(/intent/)과 밖으로 나가는 요청은 막고 센다 — 실제 주소에서 돌려도 숫자가 늘지 않는다.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd(), OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const { chromium, webkit } = createRequire(R + '/package.json')('playwright-core');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ics': 'text/calendar' };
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
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), dirs = readdirSync(P);
const e = dirs.filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const cr = await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') });
const wkDir = dirs.filter((x) => x.startsWith('webkit-')).sort().at(-1);
const wk = wkDir ? await webkit.launch({ executablePath: join(P, wkDir, 'pw_run.sh') }).catch(() => null) : null;
if (!wk) console.log('사파리 엔진 못 띄움');

const SLUGS = ['student', 'photo', 'video', 'design', 'idea'];
const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const left = (day) => Math.round((Date.parse(day) - Date.parse(today)) / 864e5);
let n = 0, bad = 0;
const phone = (w, h) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), pc = (w, h = 800) => ({ viewport: { width: w, height: h } });

async function run([nm, opt, colorScheme, br]) {
  const ok = (w, c, more = '') => { n++; if (!c) { bad++; console.log('안 됨', nm, colorScheme, w, JSON.stringify(more)); } };
  const W = opt.viewport.width, H = opt.viewport.height, wide = W >= 900;
  const c = await br.newContext({ ...opt, colorScheme, acceptDownloads: true }); const p = await c.newPage(); p.setDefaultTimeout(10000);
  const errs = [], hits = [], outs = []; p.on('pageerror', (x) => errs.push(x.message));
  await c.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { if (window.__deny) throw new Error('막힘'); window.__copied = t; } } });
    document.execCommand = () => false;
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (x) => { window.__shared = x; if (window.__cancel) throw new DOMException('닫음', 'AbortError'); } });
  });
  await c.route('**/*', (r) => {
    const u = r.request().url();
    if (u.includes('/intent/')) { hits.push(new URL(u).pathname); return r.fulfill({ status: 204 }); }
    if (u.startsWith('https://calendar.google.com')) { outs.push(u); return r.fulfill({ body: 'ok' }); }
    return r.request().method() === 'GET' && u.startsWith(base) ? r.continue() : r.abort();
  });
  const box = (s) => p.evaluate((q) => {
    const x = [...document.querySelectorAll(q)].find((y) => y.getClientRects().length); if (!x) return null;
    const r = x.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), text: x.innerText.trim() };
  }, s);
  const shot = (t) => OUT && p.screenshot({ path: `${OUT}/${nm}-${colorScheme}-${t}.png` });
  const open = async (u, s) => { await p.goto(base + u, { waitUntil: 'load' }); await p.waitForSelector(s, { state: 'attached' }); await p.waitForTimeout(250); };
  const common = async (w) => ok(`${w} 옆 밀림`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const spots = () => p.evaluate(() => {
    const at = (q) => { const x = [...document.querySelectorAll(q)].find((y) => y.getClientRects().length); return x ? Math.round(x.getBoundingClientRect().left) : null; };
    const me = [...document.querySelectorAll('a')].find((x) => x.textContent.trim() === '내 정보' && x.getClientRects().length);
    return { me: me ? Math.round(me.getBoundingClientRect().right) : null, back: at('.bl-a'), body: at('main h1, main #d-title, main .crumb'), side: at('.b-side, .acts, .frame-bar:not([hidden])'), top: [...document.querySelectorAll('.b-side, .acts, .frame-bar:not([hidden])')].map((x) => Math.round(x.getBoundingClientRect().top))[0] };
  });
  try {
    // 묶음 다섯 쪽
    let far;
    for (const s of SLUGS) {
      await open(`/c/contest/${s}/`, '.b-list'); await common(s);
      const v = await p.evaluate(() => ({
        rows: [...document.querySelectorAll('.b-rows > li')].filter((x) => x.getClientRects().length).map((x) => ({ h: x.offsetHeight, d: x.dataset.rowDeadline, g: x.parentElement.id, slug: x.dataset.slug, save: !!x.querySelector('[data-mark]'), over: (() => { const a = x.querySelector('.bd').getBoundingClientRect(), b = x.querySelector('[data-mark]')?.getBoundingClientRect(); return b ? a.bottom > b.top + 10 : false; })() })),
        lead: document.querySelector('.b-lead:not([hidden])').innerText, soon: document.getElementById('b-soon-row').hidden ? null : document.getElementById('b-soon-row').innerText,
        side: document.querySelector('.b-side a.on').innerText.replace(/\s+/g, ' '), toss: /toss\.im\/_ul|intoss:/.test(document.documentElement.innerHTML),
      }));
      ok(`${s} 건수 같음`, v.lead.includes(` ${v.rows.length}건`) && (!wide || v.side.endsWith(` ${v.rows.length}`)), [v.lead, v.side, v.rows.length]);
      ok(`${s} 줄 높이와 저장`, v.rows.every((r) => r.h >= 92 && r.save && !r.over), v.rows.filter((r) => r.h < 92 || !r.save || r.over).slice(0, 2));
      const rest = v.rows.filter((r) => r.g === 'b-rest'), soon = v.rows.filter((r) => r.g !== 'b-rest');
      ok(`${s} 접기`, soon.every((r) => left(r.d) <= 2) && (soon.length ? rest.every((r) => left(r.d) > 2) && v.soon?.includes(`${soon.length}건`) : v.soon === null), [soon.length, v.soon]);
      ok(`${s} 마감 차례`, [rest, soon].every((g) => g.every((r, i) => !i || g[i - 1].d <= r.d))); ok(`${s} 토스 링크 없음`, !v.toss);
      if (s === 'video' || s === 'photo') await shot(`묶음-${s}`);
      if (s === 'video') {
        far = rest.find((r) => r.d < '9999' && left(r.d) >= 8)?.slug;
        const chips = await box('.b-chips'), side = await box('.b-side');
        ok('알약과 상자 자리', wide ? !chips && side?.w === 340 : chips && !side, [chips, side]);
        if (soon.length) {
          await p.click('#b-soon-row'); await p.waitForTimeout(900); const h = await box('#soon-h');
          ok('곧 마감 줄 → 끝 묶음', h.t >= 48 && h.b <= H, h); await shot('묶음-끝');
        }
        const m = p.locator('#b-rest [data-mark]').first(); await m.click(); await p.waitForTimeout(150);
        ok('묶음에서 저장', await m.getAttribute('aria-pressed') === 'true'); await m.click();
      }
    }
    await open('/c/contest/', '.b-chips'); await common('공모전 전체'); ok('공모전 목록의 알약 다섯', await p.locator('.b-chips a:visible').count() === 5); await shot('공모전전체');
    await open('/c/contest/video/cal/', '.cta-bar'); await common('묶음 캘린더'); ok('묶음 캘린더 주소', (await p.content()).includes('contest-video.ics'));

    // 묶음 → 상세 → 준비
    await open('/c/contest/video/', '.b-list'); const s1 = await spots();
    await p.click(`li[data-slug="${far}"] a.row`); await p.waitForURL(`**/g/${far}/**`); await p.waitForTimeout(400); const s2 = await spots(); await common('상세'); await shot('상세');
    if (wide) ok('묶음과 상세 자리 같음', s1.me === s2.me && s1.body === s2.body && s1.side === s2.side && Math.abs(s1.top - s2.top) <= 1, [s1, s2]);
    ok('할 일 묶음에 캘린더 줄 없음', await p.locator('.acts [data-act="ics"]').count() === 0);
    const sv = await box('#save-btn'), sh = await box('#share-btn'), ct = await box('.acts .cta');
    if (wide) ok('PC 상자 차례', ct.b < sv.t && sv.t === sh.t && sv.h === 44 && sh.h === 44 && Math.abs(sv.w - sh.w) <= 1 && sv.text === '저장' && sh.text === '공유', [ct, sv, sh]);
    else { const z = W < 360 ? 48 : 56, g = W < 360 ? 6 : 8; ok('폰 하단 바', sv.w === z && sh.w === z && sh.l - sv.r === g && ct.l - sh.r === g && ct.h === 56 && await p.evaluate(() => { const a = document.querySelector('.acts .cta'), r = document.createRange(); r.selectNodeContents(a); return r.getClientRects().length === 1 && a.scrollWidth <= a.clientWidth; }), [sv, sh, ct]); }

    // 캘린더 고르는 창
    const btn = await box('#cal-add'); ok('캘린더 단추 높이', btn.h === 44, btn);
    const when = () => p.evaluate(() => document.querySelector('.cal-pick')?.open ?? false), y0 = await p.evaluate(() => scrollY);
    await p.click('#cal-add'); await p.waitForTimeout(400);
    let s = await box('.cal-pick'); const b2 = await box('#cal-add');
    ok('창 자리', wide ? s.w === 320 && s.l === b2.l && s.t - b2.b === 4 : s.l === 0 && s.w === W && s.b === H, [s, b2]); ok('열어도 화면이 안 움직임', await p.evaluate(() => scrollY) === y0);
    ok('창 글', /어느 캘린더에 담을까요\?/.test(s.text) && /마감을 담아요/.test(s.text) && /7일 전과 하루 전 아침 9시에 알려 줘요/.test(s.text), s.text); await shot('캘린더창');
    ok('창을 연 것은 안 셈', !hits.some((h) => h.includes('/cal/add/')), hits);
    await p.mouse.click(s.l + 8, s.t + 8); ok('안쪽 여백은 안 닫힘', await when());
    await p.keyboard.press('Escape'); await p.waitForTimeout(100); ok('Esc로 닫힘', !(await when()) && await p.evaluate(() => document.activeElement?.id) === 'cal-add');
    await p.click('#cal-add'); await p.waitForTimeout(350); await p.mouse.click(wide ? W - 10 : W / 2, wide ? H - 10 : 20); await p.waitForTimeout(100); ok('바깥 누름으로 닫힘', !(await when()));
    if (!wide) { await p.click('#cal-add'); await p.waitForTimeout(350); await p.click('.cal-pick button'); await p.waitForTimeout(100); ok('닫기 단추', !(await when())); }
    await p.click('#cal-add'); await p.waitForTimeout(350);
    const [pop] = await Promise.all([c.waitForEvent('page'), p.click('[data-cal=google]')]); await pop.waitForLoadState().catch(() => {}); await pop.close();
    const g = new URL(outs.at(-1) ?? 'http://x'); ok('구글 새 일정', g.searchParams.get('action') === 'TEMPLATE' && !!g.searchParams.get('text') && /^\d{8}/.test(g.searchParams.get('dates') ?? ''), outs.at(-1));
    await p.bringToFront(); await p.click('#cal-add'); await p.waitForTimeout(350);
    const [file] = await Promise.all([p.waitForEvent('download'), p.click('[data-cal=file]')]); const ics = readFileSync(await file.path(), 'utf8');
    ok('파일의 알림 둘', (ics.match(/BEGIN:VALARM/g) ?? []).length === 2 && ics.includes('BEGIN:VEVENT'), file.url());
    await p.waitForTimeout(150); let t = await box('#toast'); ok('파일 알림 글', t?.text === '일정 파일을 받았어요. 열면 담겨요' && !(await when()), t);
    ok('담기는 두 번 셈', hits.filter((h) => h === `/intent/cal/add/${far}`).length === 2, hits);

    // 공유
    await p.waitForTimeout(3300); await p.click('#share-btn'); await p.waitForTimeout(120);
    const touch = !!opt.hasTouch, link = `/g/${far}/?from=share`;
    if (touch) {
      const x = await p.evaluate(() => window.__shared); ok('폰 공유 창', x?.url.endsWith(link) && x.title.length > 2, x);
      await p.evaluate(() => { window.__cancel = true; }); await p.click('#share-btn'); await p.waitForTimeout(150); ok('그냥 닫으면 조용함', !(await box('#toast')));
      await p.evaluate(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); }); await p.click('#share-btn'); await p.waitForTimeout(120);
    }
    ok('주소 복사', (await p.evaluate(() => window.__copied))?.endsWith(link)); t = await box('#toast'); await shot('공유');
    const bar = await box('.cta-bar'); ok('복사 알림', t?.text === '링크를 복사했어요' && (wide ? H - t.b === 32 : bar.t - t.b === 10), [t, bar]);
    await p.waitForTimeout(2300); ok('2초 뒤 사라짐', !(await box('#toast')));
    await p.evaluate(() => { window.__deny = true; }); await p.click('#share-btn'); await p.waitForTimeout(150); t = await box('#toast');
    ok('복사 막힘 글', t?.text === '복사하지 못했어요. 주소창의 주소를 복사해 주세요' && t.l >= 0 && t.r <= W, t); await shot('복사막힘');
    await open(link, '#share-btn'); ok('검색용 주소는 원래 것', await p.evaluate(() => !document.querySelector('link[rel=canonical]').href.includes('?')));
    await p.click('.acts .cta'); await p.waitForURL('**/start/frame/**'); await p.waitForTimeout(700); if (wide) { const s3 = await spots(); ok('상세와 준비 자리 같음', s2.back === s3.back && s2.me === s3.me && s2.side === s3.side, [s2, s3]); }

    // 앞줄 접기
    for (const u of ['/', '/find/']) {
      await open(u, '#soon-row'); await p.waitForTimeout(700); await common(`접기 ${u}`);
      const row = await box('#soon-row'); if (!row) { ok(`${u} 접은 줄`, false); continue; }
      const cnt = Number(row.text.match(/([\d,]+)건/)[1].replace(/,/g, '')), badges = () => p.evaluate(() => [...document.querySelectorAll('#list .bd, #results .bd, main li .bd')].filter((x) => x.getClientRects().length && !x.closest('.b-soon') && !x.closest('#cont-list')).map((x) => x.innerText).slice(0, 20));
      const b0 = await badges(); ok(`${u} D-3부터`, b0.length > 5 && !b0.some((x) => /오늘|D-day|D-[12]$/.test(x)), b0); ok(`${u} 줄 높이`, row.h === 56, row); await shot(`접기${u === '/' ? '첫화면' : '찾기'}`);
      await p.click('#soon-row'); await p.waitForTimeout(400); const b1 = await badges();
      ok(`${u} 누르면 그것만`, await box('#soon-chip') && !(await box('#soon-row')) && b1.length > 0 && b1.every((x) => /오늘|D-day|D-[12]$/.test(x)), b1.slice(0, 5)); ok(`${u} 건수 글`, (await p.locator('main').innerText()).includes(`${cnt.toLocaleString('ko-KR')}건`), cnt);
      await shot(`접기눌림${u === '/' ? '첫화면' : '찾기'}`);
      if (u === '/find/') {
        const a = p.locator('main li a[href^="/g/"]:visible').first(); await a.click(); await p.waitForTimeout(500);
        if (!p.url().includes('/g/')) await p.goto(base + `/g/${far}/`); await p.goBack(); await p.waitForTimeout(900); ok('돌아와도 그대로', await box('#soon-chip'), p.url());
      }
      await p.click('#soon-chip'); await p.waitForTimeout(400); ok(`${u} 알약을 누르면 풀림`, await box('#soon-row') && !(await box('#soon-chip')));
    }
    ok('오류 없음', !errs.length, errs);
  } catch (x) { ok('끝까지', false, x.message.split('\n').slice(0, 3).join(' ')); await shot('멈춤'); }
  await c.close();
}
const list = [['폰390', phone(390, 664), 'light', cr], ['폰390', phone(390, 664), 'dark', cr], ['폰320', phone(320, 568), 'light', cr], ['PC1280', pc(1280), 'light', cr], ['PC1280', pc(1280), 'dark', cr], ['PC900', pc(900), 'light', cr], ['폭899', pc(899), 'light', cr]];
if (wk) list.push(['사파리390', phone(390, 664), 'light', wk], ['사파리1280', pc(1280), 'light', wk]);
await Promise.all(list.map(run));
await cr.close(); await wk?.close(); server?.close();
console.log(`확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
