// 전부 무료 판(12/23) 눌러 보기 — 처음 온 사람이 폰·PC에서 맞는 대회·상세 → 준비 틀 → AI 초안까지 막힘 없이 간다. 글자·주소에 유료 흔적 0.
// 사용: node scripts/free-e2e.ts [주소] [그림 폴더] — 주소가 없으면 dist를 띄우고 초안 서버는 대역, 주소를 주면 실제 서버(초안을 실제로 1개 만든다)
import { chromium, type Page } from 'playwright-core';
import { createServer } from 'node:http';
import { existsSync, readFileSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';

const live = process.argv[2]?.startsWith('http') ? process.argv[2].replace(/\/$/, '') : null;
const shots = process.argv[3] ?? (live ? undefined : process.argv[2]);
if (shots) mkdirSync(shots, { recursive: true });
const PAID = /구독|무료 1|유료|결제|커피 한 잔|잠겼|토스|월 [\d,]+원|4,?9\d\d원/;
const TOSS_LINK = /toss\.onelink|minion\.toss|intoss:/;
const TYPE: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

let base = live ?? '';
const made = new Set<string>(); let posts = 0; const whoSeen: string[] = [];
const server = createServer((req, res) => {
  const u = new URL(req.url!, 'http://x');
  if (u.pathname === '/api/team/draft') {
    const send = (j: object) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(j)); };
    const ok = (slug: string) => send({ ok: true, slug, preview: { heading: '창의성', text: '쓸 것', truncated: false }, headings: ['창의성', '실현가능성'], sections: ['창의성', '실현가능성'].map((h) => ({ heading: h, body: `- 쓸 것: ${h}에서 보는 점을 한 줄로 적어요\n- 넣을 근거: 비교표\n- 예시 문장: [내 경험]에서 겪은 일을 풀어요` })) });
    if (req.method === 'GET') { const s = u.searchParams.get('s') ?? ''; return made.has(s) ? ok(s) : send({ fallback: 'frame', reason: 'not_made' }); }
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      const j = JSON.parse(b); posts += 1; whoSeen.push(j.who);
      if (posts > 3) return send({ fallback: 'frame', reason: 'person_cap' });
      setTimeout(() => { made.add(j.slug); if (posts === 2) send({ fallback: 'frame', reason: 'warming' }); else ok(j.slug); }, 700);
    });
    return;
  }
  let f = join('dist', decodeURIComponent(u.pathname)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { res.statusCode = 404; return void res.end(); }
  res.setHeader('content-type', TYPE[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f));
});
if (!live) { await new Promise<void>((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${(server.address() as { port: number }).port}`; }

const exe = readdirSync(join(process.env.HOME!, 'Library/Caches/ms-playwright')).filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1);
const root = join(process.env.HOME!, 'Library/Caches/ms-playwright', exe!); const dir = readdirSync(root).find((d) => d.startsWith('chrome-headless-shell'))!;
const browser = await chromium.launch({ executablePath: join(root, dir, 'chrome-headless-shell') });
const VIEW = { 폰: { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }, PC: { viewport: { width: 1280, height: 800 } } } as const;

async function clean(page: Page, where: string) {
  const got = await page.evaluate(() => ({ text: document.body.innerText + document.title, links: [...document.querySelectorAll('a')].map((a) => a.href), over: document.documentElement.scrollWidth - innerWidth }));
  assert.ok(!PAID.test(got.text), `${where}: ${got.text.match(PAID)?.[0]}`);
  assert.deepEqual(got.links.filter((h) => TOSS_LINK.test(h)), [], where);
  assert.ok(got.over <= 0, `${where} 가로 넘침 ${got.over}`);
}
let n = 0;
for (const [name, opt] of Object.entries(VIEW)) {
  posts = 0; made.clear();
  const ctx = await browser.newContext(opt as object); const page = await ctx.newPage();
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
  const shot = async (t: string) => { if (shots) await page.screenshot({ path: join(shots, `${name}-${t}.png`) }); };
  const go = async (p: string) => { await page.goto(base + p, { waitUntil: 'networkidle' }); await clean(page, `${name} ${p}`); n += 1; };
  for (const p of ['/', '/me/', '/pro/', '/refund/', '/terms/', '/privacy/', '/c/contest/cal/', '/portfolio/university/', '/start/review/']) await go(p);
  // 질문 3개 → 맞는 대회
  await go('/start/');
  for (let i = 0; i < 3; i++) { await page.locator('#q-list button:visible, .opt:visible, [role=radio]:visible').first().click(); await page.waitForTimeout(500); }
  await page.waitForURL('**/start/picks/**', { timeout: 8000 }); await page.waitForSelector('#pick-cta:visible'); await page.waitForTimeout(600);
  await clean(page, `${name} 맞는 대회`); await shot('1-맞는대회');
  const label = await page.locator('#pick-cta').innerText(); const ready = live && label === '이 대회 초안 보기'; // 실제 서버에는 앞에서 만든 초안이 남아 있다
  if (!ready) { assert.equal(label, '이 대회로 초안 만들기'); assert.equal(await page.locator('#pick-note').innerText(), '하루에 3번까지 만들 수 있어요'); }
  // 버튼 하나로 초안까지
  await page.click('#pick-cta'); if (!ready) { await page.waitForSelector('#draft-make[aria-busy]', { timeout: 8000 }); await shot('2-만드는중'); }
  await page.waitForSelector('#draft-cta:not([hidden])', { timeout: 60000 }); await page.waitForTimeout(300); await clean(page, `${name} 초안`); await shot('3-초안');
  assert.ok(await page.locator('#items .part').count() >= 1); assert.ok(await page.locator('#draft-cta').isVisible());
  const slug = new URL(page.url()).searchParams.get('g')!;
  await page.reload({ waitUntil: 'networkidle' }); assert.ok(await page.locator('#draft-cta').isVisible(), '다시 열어도 초안');
  await page.click('#links a.to-editor'); await page.waitForSelector('#edit:not([hidden])'); await clean(page, `${name} 편집기`); await shot('4-편집기');
  if (live) { assert.deepEqual(errs, []); await ctx.close(); continue; }
  // 맞는 대회가 아닌 상세에서 두 번째(늦게 오는 초안)·세 번째·한도
  const pool = JSON.parse(readFileSync('dist/start/pool.json', 'utf8')) as unknown[][];
  const picked = new Set([slug]); const next = () => { const s = String(pool.find((r) => !picked.has(String(r[0])) && existsSync(`dist/g/${r[0]}/index.html`) && readFileSync(`dist/g/${r[0]}/index.html`, 'utf8').includes('이 대회로 초안 만들기'))![0]); picked.add(s); return s; };
  await go(`/g/${next()}/`); await shot('5-상세'); await page.click('.cta-bar a.cta'); await page.waitForSelector('#draft-cta:not([hidden])', { timeout: 15000 });
  const third = next(); await go(`/start/frame/?g=${third}`); assert.equal(posts, 2, '열기만 하면 만들지 않는다'); assert.ok(await page.locator('#body').isVisible()); await shot('6-준비틀');
  await page.click('#draft-make'); await page.waitForSelector('#draft-cta:not([hidden])');
  await go(`/start/frame/?g=${next()}`); await page.click('#draft-make'); await page.waitForFunction(() => document.getElementById('nogw')!.textContent!.includes('내일 다시')); await shot('7-하루끝');
  assert.ok(await page.locator('#draft-make').isHidden(), '다 쓰면 흐린 버튼 없음'); assert.ok(await page.locator('#copy-md').isEnabled());
  assert.equal(new Set(whoSeen.slice(-4)).size, 1, '같은 기기 번호'); assert.match(whoSeen.at(-1)!, /^[0-9a-f-]{36}$/);
  await page.goto(`${base}/start/subscribe/?g=${third}`); await page.waitForURL('**/start/frame/?g=*');
  assert.deepEqual(errs, []); await ctx.close();
}
await browser.close(); server.close();
console.log(`통과 — ${live ?? 'dist'} 폰·PC, 화면 ${n}곳`);
