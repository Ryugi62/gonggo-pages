// 사용: node scripts/small-shape-e2e.mjs [그림 폴더] [주소] — 한도 두 줄, 기다림 글, 복사 알림, PC 폭, 원문 화살표를 창 크기와 테마마다 동시에 재 본다.
// 주소가 없으면 dist를 띄운다. 초안 서버는 대역이라 하루 횟수를 쓰지 않고, 실제 주소에서도 밖으로 보내는 요청은 막는다.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
const R = process.cwd(), OUT = process.argv[2]; if (OUT) mkdirSync(OUT, { recursive: true });
const { chromium, webkit } = createRequire(R + '/package.json')('playwright-core');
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
const P = join(process.env.HOME, 'Library/Caches/ms-playwright'), dirs = readdirSync(P);
const e = dirs.filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1), d = readdirSync(join(P, e)).find((x) => x.startsWith('chrome-headless-shell'));
const cr = await chromium.launch({ executablePath: join(P, e, d, 'chrome-headless-shell') });
const wkDir = dirs.filter((x) => x.startsWith('webkit-')).sort().at(-1);
const wk = wkDir ? await webkit.launch({ executablePath: join(P, wkDir, 'pw_run.sh') }).catch((x) => (console.log('사파리 엔진 못 띄움', x.message.split('\n')[0]), null)) : null;
if (!wkDir) console.log('사파리 엔진 없음');

const G = 'g-84fd5de3', N1 = '하루에 3번까지 만들 수 있어요', N2 = '학교처럼 같이 쓰는 인터넷은 더 일찍 끝날 수 있어요';
let n = 0, bad = 0;
const phone = (w, h) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), pc = (w, h = 800) => ({ viewport: { width: w, height: h } });
const rect = (p, s) => p.evaluate((q) => {
  const x = [...document.querySelectorAll(q)].find((y) => y.getClientRects().length); if (!x) return null;
  const r = x.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), text: x.innerText.trim() };
}, s);

async function run([nm, opt, colorScheme, br]) {
  const ok = (w, c, more = '') => { n++; if (!c) { bad++; console.log('안 됨', nm, colorScheme, w, JSON.stringify(more)); } };
  const wide = opt.viewport.width >= 900, H = opt.viewport.height;
  const c = await br.newContext({ ...opt, colorScheme }); const p = await c.newPage(); p.setDefaultTimeout(12000);
  const errs = []; p.on('pageerror', (x) => errs.push(x.message));
  await p.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } }); });
  let release, made;
  await p.route('**/*', (r) => {
    const q = r.request();
    if (q.url().includes('/api/team/')) { if (q.method() === 'GET') return r.fulfill({ json: { fallback: 'frame', reason: 'not_made' } }); release = () => r.fulfill({ json: made }); return undefined; }
    return q.method() === 'GET' && q.url().startsWith(base) ? r.continue() : r.abort();
  });
  const shot = (t) => OUT && p.screenshot({ path: `${OUT}/${nm}-${colorScheme}-${t}.png` });
  const open = async (u, s) => { await p.goto(base + u, { waitUntil: 'load' }); await p.waitForSelector(s); await p.waitForTimeout(300); };
  const common = async (w) => ok(`${w} 옆 밀림`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const two = async (w, s) => { const r = await rect(p, s); ok(`${w} 두 줄`, r && r.text === `${N1}\n${N2}` && r.h <= 40 && r.t >= 56 && r.b <= H, r); };
  const heads = () => p.evaluate(() => {
    const me = [...document.querySelectorAll('a')].find((x) => x.textContent.trim() === '내 정보' && x.getClientRects().length);
    return { back: Math.round(document.querySelector('.bl-a').getBoundingClientRect().left), me: me ? Math.round(me.getBoundingClientRect().right) : null };
  });
  const footSeen = async (w) => {
    const r = await p.evaluate(() => {
      scrollTo({ top: 1e6, behavior: 'instant' });
      const f = [...document.querySelectorAll('.foot *, main > :not(.cta-bar,.acts,.toast,script,style) *')].filter((x) => x.offsetHeight > 1 && !x.closest('.cta-bar') && !x.closest('details:not([open]) > :not(summary)') && getComputedStyle(x).position !== 'fixed').sort((x, y) => x.getBoundingClientRect().bottom - y.getBoundingClientRect().bottom).at(-1), b = [...document.querySelectorAll('.cta-bar')].find((x) => x.offsetHeight && getComputedStyle(x).position === 'fixed');
      const y = { f: f.getBoundingClientRect().bottom, b: b ? b.getBoundingClientRect().top : innerHeight }; scrollTo({ top: 0, behavior: 'instant' }); return y;
    });
    ok(`${w} 끝 글 안 가림`, r.f <= r.b, r);
  };
  const arrow = async (w, s) => {
    const r = await p.evaluate((q) => {
      const a = document.querySelector(q); if (!a) return null;
      const c = getComputedStyle(a, '::after'), g = document.createRange(); g.selectNodeContents(a);
      const t = g.getBoundingClientRect(), b = a.getBoundingClientRect();
      return { text: a.textContent, w: c.width, h: c.height, mask: (c.maskImage || c.webkitMaskImage).slice(0, 3), off: Math.abs((t.top + t.bottom) / 2 - (b.top + b.bottom) / 2), gap: b.right - t.right };
    }, s);
    ok(`${w} 화살표`, r && !r.text.includes('↗') && r.w === '16px' && r.h === '16px' && r.mask === 'url' && r.off <= 1 && Math.abs(r.gap - 20) <= 1, r);
  };
  try {
    await open(`/g/${G}/`, '#cta-note'); await two('상세', '#cta-note'); await arrow('상세', '.iv-src'); await common('상세');
    const h1 = await heads(); await shot('1상세'); await footSeen('상세');

    await open(`/start/frame/?g=${G}`, '#bar:not([hidden])'); await two('준비', '#nogw'); await common('준비');
    const h2 = await heads(); await shot('2준비');
    const mk = await rect(p, '#draft-make'), cp = await rect(p, '#copy-md'), nt = await rect(p, '#nogw');
    if (wide) {
      ok('PC 머리줄 자리 같음', h1.me && h1.back === h2.back && h1.me === h2.me, [h1, h2]);
      ok('PC 상자 차례', mk.b < cp.t && cp.b < nt.t && mk.h === 52 && cp.h === 52, [mk, cp, nt]);
    } else ok('폰 버튼 차례', cp.r < mk.l && nt.b <= mk.t, [mk, cp, nt]);
    await footSeen('준비');
    await p.click('#copy-md'); let t = await rect(p, '#toast');
    ok('준비 복사 알림', t && (wide ? t.t - cp.b === 8 : (await rect(p, '#bar')).t - t.b === 8), t);

    await open(`/start/draft/?g=${G}`, '#edit:not([hidden])'); await p.fill('#idea', '동네 어르신 이야기를 모은 문구');
    await p.locator('#gen').scrollIntoViewIfNeeded(); await two('편집', '#gen-msg'); await arrow('편집', '[data-topic] a'); await common('편집');
    const hs = (await p.locator('[data-outline] ol li').allTextContents()).map((x) => x.split(' · ')[0].trim());
    made = { ok: true, slug: G, preview: { heading: hs[0], text: '쓸 것', truncated: false }, headings: hs, sections: hs.map((h) => ({ heading: h, body: `예시 문장: [내 경험]에서 겪은 일을 ${h}에 맞춰 풀어요` })) };
    const y0 = await p.evaluate(() => document.getElementById('gen').getBoundingClientRect().top + scrollY);
    await p.click('#gen'); await p.waitForTimeout(250);
    const w = await rect(p, '#gen-msg'), g = await rect(p, '#gen'), y1 = await p.evaluate(() => document.getElementById('gen').getBoundingClientRect().top + scrollY);
    ok('기다림 글', w.text.includes('기다려') && w.t >= 56 && w.b <= H && g.t - w.b === 8, [w, g]); ok('누른 버튼이 안 움직임', Math.abs(y1 - y0) <= 1, [y0, y1]);
    await shot('3만드는중');
    release(); await p.waitForSelector('#sections textarea'); await p.waitForTimeout(800);
    const dn = await rect(p, '#gen-msg'); ok('완료 글', dn.t >= 56 && dn.b <= H && dn.text.startsWith('초안을 만들었어요'), dn);

    await p.locator('#sections textarea').last().fill('고친 글'); await p.click('#copy-all'); await p.waitForTimeout(100);
    t = await rect(p, '#toast'); const bar = await rect(p, '#copy-bar');
    ok('복사 알림', t && t.text === '전체를 복사했어요' && t.t >= 56 && bar.t - t.b === 8, [t, bar]);
    if (wide) ok('알림 폭', t.r - t.l <= 420 && Math.abs(t.l + t.r - opt.viewport.width) <= 16, t);
    ok('만들기 글 그대로', (await p.locator('#gen-msg').textContent()).startsWith('초안을 만들었어요'));
    ok('복사한 글', (await p.evaluate(() => window.__copied)).includes('고친 글')); await shot('4복사');
    await p.waitForTimeout(2000); await p.click('#copy-all'); await p.waitForTimeout(1800); ok('다시 누르면 새로 셈', await p.locator('#toast').isVisible());
    await p.waitForTimeout(1700); ok('알림 사라짐', await p.locator('#toast').isHidden());

    // 맞는 대회 — 질문 셋에 답한 사람처럼 눌러 간다
    await open('/start/?q=1', 'main');
    for (let i = 0; i < 8 && !p.url().includes('/start/picks'); i++) {
      const o = p.locator('main button:visible, main label:visible').filter({ hasNotText: /건너|이전|뒤로/ }).first();
      if (await o.count()) await o.click().catch(() => {});
      const go = p.locator('.cta-bar button:visible, .cta-bar a:visible').first(); if (await go.count()) await go.click({ timeout: 1500 }).catch(() => {});
      await p.waitForTimeout(300);
    }
    if (p.url().includes('/start/picks')) {
      await p.waitForSelector('#pick-bar:not([hidden])'); await p.waitForTimeout(500);
      if (await p.locator('#pick-note').isVisible()) { await two('맞는 대회', '#pick-note'); await footSeen('맞는 대회'); } else console.log('맞는 대회 첫 공고가 초안을 못 만드는 공고라 안내 없음', nm);
      await common('맞는 대회'); await shot('5맞는대회');
    } else { ok('맞는 대회까지 감', false, p.url()); await shot('5멈춤'); }
    ok('오류 없음', !errs.length, errs);
  } catch (x) { ok('끝까지', false, x.message.split('\n')[0]); await shot('멈춤'); }
  await c.close();
}
const list = [['폰390', phone(390, 664), 'light', cr], ['폰390', phone(390, 664), 'dark', cr], ['폰320', phone(320, 568), 'light', cr], ['PC1280', pc(1280), 'light', cr], ['PC1280', pc(1280), 'dark', cr], ['PC900', pc(900), 'light', cr], ['폭899', pc(899), 'light', cr]];
if (wk) list.push(['사파리390', phone(390, 664), 'light', wk], ['사파리1280', pc(1280), 'light', wk]);
await Promise.all(list.map(run));
await cr.close(); await wk?.close(); server?.close();
console.log(`확인 ${n} · 안 됨 ${bad}`); process.exit(bad ? 1 : 0);
