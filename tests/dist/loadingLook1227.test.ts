import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { firstRows } from './_rules.ts';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { homedir } from 'node:os';
import { chromium, type Browser, type Page } from 'playwright-core';

// 12/27 받는 동안 모습(디자이너 정한모양-받는동안-2026-12-27): 기본 조건이면 서버 앞 30줄이 자료가 온 뒤와 같은 공고·순서·높이·글(A),
// 줄이 달라질 수 있는 때(돌아오기·주소 조건)는 회색 틀(B). 목록 칸은 건수 줄 아래부터 첫 화면 끝까지 — 결과 0·1줄로 돌아와도 밀림 0.1 아래
const DIST = join(process.cwd(), 'dist');
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const chromePath = (): string | undefined => {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const root = join(homedir(), 'Library/Caches/ms-playwright');
  return existsSync(root) ? readdirSync(root).filter((n) => n.startsWith('chromium_headless_shell')).sort().reverse()
    .map((d) => join(root, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')).find((p) => existsSync(p)) : undefined;
};
const buildDay = (readFileSync(join(DIST, 'find/index.html'), 'utf8').match(/data-build="([\d-]+)"/) ?? [])[1];
const kstToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

describe('받는 동안 모습: 서버 줄 그대로(A) · 회색 틀(B) · 목록 칸 최소 높이', () => {
  let srv: Server; let browser: Browser; let base = '';
  let release: () => void = () => {};
  let gate = Promise.resolve();
  beforeAll(async () => {
    srv = createServer((req, res) => {
      let p = decodeURIComponent((req.url ?? '/').split('?')[0]!);
      if (p.endsWith('/')) p += 'index.html';
      const f = join(DIST, p);
      if (!f.startsWith(DIST) || !existsSync(f) || statSync(f).isDirectory()) { res.statusCode = 404; res.end('x'); return; }
      const send = () => { res.setHeader('content-type', MIME[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f)); };
      if (p === '/start/all.json') void gate.then(send); else send();
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
    browser = await chromium.launch({ executablePath: chromePath() });
  });
  afterAll(async () => { release(); await browser?.close(); srv?.close(); });
  const hold = () => { gate = new Promise<void>((r) => { release = r; }); };
  // 폰 첫 화면은 주제마다 줄 셋(#home-view), PC는 첫 주제 목록 — 보이는 쪽을 잰다(§110)
  const rows = (pg: Page) => pg.evaluate(() => [...document.querySelectorAll(innerWidth <= 760 ? '#home-view a.row' : '#list-wrap a.row')].slice(0, 30)
    .map((a) => [a.getAttribute('href'), Math.round(a.closest('li')!.getBoundingClientRect().height), a.querySelector('.rt')!.textContent!.replace(/\s+/g, ' ').trim()].join(' | ')));
  const page = async (width: number, find?: string) => {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 800 } });
    await ctx.route('**/*', (r) => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    await ctx.addInitScript((f) => {
      if (f && !sessionStorage.getItem('gk_t')) { sessionStorage.setItem('gk_find', f); sessionStorage.setItem('gk_t', '1'); sessionStorage.setItem('gk_find_from_filter', '1'); }
      const w = window as unknown as { shift: number }; w.shift = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!(e as unknown as { hadRecentInput: boolean }).hadRecentInput) w.shift += (e as unknown as { value: number }).value; }).observe({ type: 'layout-shift', buffered: true });
    }, find ?? '');
    return { ctx, pg: await ctx.newPage() };
  };

  for (const path of ['/', '/find/']) for (const width of [320, 390, 1280]) it(`${path} 폭 ${width}: 기본 조건이면 받기 전과 뒤 앞 30줄이 같다`, async () => {
    hold();
    const { ctx, pg } = await page(width);
    try {
      await pg.goto(base + path, { waitUntil: 'domcontentloaded' });
      await pg.locator('#list-wrap[aria-busy]').waitFor({ state: 'attached' });
      const sk = await pg.locator('#list-wrap').evaluate((e) => e.classList.contains('sk'));
      expect(sk).toBe(buildDay !== kstToday);   // 빌드 날짜가 오늘이 아니면 3일 안 마감 접는 선이 달라 B
      const before = await rows(pg);
      release();
      await pg.waitForFunction(() => !document.querySelector('#list-wrap')?.hasAttribute('aria-busy') && document.querySelector('#list-wrap [data-mark]'));
      if (!sk) expect(await rows(pg)).toEqual(before);
      expect(before.length).toBeGreaterThanOrEqual(width <= 760 ? 30 : Math.min(20, firstRows().length))   /* 첫 주제가 스무 줄이 안 되는 날도 있다 */;
    } finally { await ctx.close(); }
  });

  // 줄 수가 날마다 바뀌어도 늘 30줄이 넘는 말로 잰다(디자인은 12/27에 한 건이 닫혀 29줄)
  for (const [q, n] of [['zzqqxx없는말', 0], ['지원사업', 30]] as const) for (const width of [390, 1280]) it(`검색어 결과 ${n}줄로 돌아오면 회색 틀로 열고 밀림 0.1 아래 (폭 ${width})`, async () => {
    hold();
    const { ctx, pg } = await page(width, JSON.stringify({ text: q, chip: 'all', sort: 'soon', due: 'all', shown: 30, y: 0 }));
    try {
      await pg.goto(base + '/find/', { waitUntil: 'domcontentloaded' });
      await pg.locator('#list-wrap[aria-busy]').waitFor({ state: 'attached' });
      expect(await pg.locator('#list-wrap').evaluate((e) => e.classList.contains('sk') && getComputedStyle(e).pointerEvents === 'none')).toBe(true);
      expect(await pg.locator('#soon-row').isVisible()).toBe(false);   // 검색어가 있으면 3일 안 마감 줄은 안 접는다 — 처음부터 자리 없음
      setTimeout(release, 600);
      await pg.waitForFunction(() => !document.querySelector('#list-wrap')?.hasAttribute('aria-busy') && !document.querySelector('#list-wrap.sk'));
      await pg.waitForTimeout(800);
      expect(await pg.locator('#list-wrap a.row').count()).toBe(n);
      expect(await pg.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.1);
      if (!n) {   // 결과 없음: 글, 할 일, 주제로 가는 줄(§110). 풀 필터가 없으면 필터 풀기도 없다
        expect(await pg.locator('#empty').innerText()).toContain('맞는 공고가 없어요');
        expect(await pg.locator('#reset-find').isVisible()).toBe(false);
        expect(await pg.locator('#empty-topics a').count()).toBe(4);
      }
    } finally { await ctx.close(); }
  });

  it('목록 줄의 AI 표시는 서버 줄에도 같은 글로 있다', () => {
    const html = readFileSync(join(DIST, 'find/index.html'), 'utf8');
    const n = firstRows().filter((l) => l.aiUse === 'FORBIDDEN' || l.aiUse === 'ALLOWED').length;   // 앞 줄에 AI 표시 공고가 없는 날도 있다(12/29)
    if (n) expect(html).toMatch(/data-find-ai="(red|green|orange)"> · AI/); else expect(html).not.toMatch(/data-find-ai="(red|green|orange)"> · AI/);
  });
});
