import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { homedir } from 'node:os';
import { chromium, type Browser } from 'playwright-core';

// §87 첫 화면과 찾기는 목록 자료를 받는 동안에도 목록 자리를 비워 두지 않는다 — 접으면 아래 「분류별로 보기」가 올라왔다 내려간다(12/26 첫 화면 폰 1.20, PC 0.54)
const DIST = join(process.cwd(), 'dist');
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const chromePath = (): string | undefined => {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const root = join(homedir(), 'Library/Caches/ms-playwright');
  return existsSync(root) ? readdirSync(root).filter((n) => n.startsWith('chromium_headless_shell')).sort().reverse()
    .map((d) => join(root, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')).find((p) => existsSync(p)) : undefined;
};
const saved = (JSON.parse(readFileSync(join(DIST, 'app-data/catalog.json'), 'utf8')) as { slug: string; deadline: string | null }[])
  .filter((r) => (r.deadline ?? '') > '2027-01-15').slice(0, 2).map((r) => r.slug);

describe('§87 열린 뒤 화면이 밀리지 않는다', () => {
  let srv: Server; let browser: Browser; let base = '';
  beforeAll(async () => {
    srv = createServer((req, res) => {
      let p = decodeURIComponent((req.url ?? '/').split('?')[0]!);
      if (p.endsWith('/')) p += 'index.html';
      const f = join(DIST, p);
      if (!f.startsWith(DIST) || !existsSync(f) || statSync(f).isDirectory()) { res.statusCode = 404; res.end('x'); return; }
      const send = () => { res.setHeader('content-type', MIME[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f)); };
      if (p === '/start/all.json') setTimeout(send, 700); else send();   // 느린 폰처럼 목록 자료가 늦게 온다
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
    browser = await chromium.launch({ executablePath: chromePath() });
  });
  afterAll(async () => { await browser?.close(); srv?.close(); });

  const open = async (path: string, width: number, keep: string[] = []) => {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 800 }, isMobile: width < 700, hasTouch: width < 700 });
    await ctx.route('**/*', (r) => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    await ctx.addInitScript((slugs) => {
      if (slugs.length) localStorage.setItem('gk_saved', JSON.stringify(slugs));
      const w = window as unknown as { shift: number }; w.shift = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) w.shift += (e as unknown as { value: number }).value; }).observe({ type: 'layout-shift', buffered: true });
    }, keep);
    const pg = await ctx.newPage();
    await pg.goto(base + path);
    return { ctx, pg };
  };

  for (const path of ['/', '/find/']) for (const width of [390, 1280]) for (const keep of [[], saved]) {
    it(`${path} 폭 ${width}${keep.length ? ' · 저장한 공고 2개' : ''}: 밀림 값 0.1 아래`, async () => {
      const { ctx, pg } = await open(path, width, keep);
      try {
        await pg.waitForFunction(() => !document.querySelector('#list-wrap')?.hasAttribute('aria-busy') && document.querySelector('#list-wrap a.row'));
        await pg.waitForTimeout(800);
        expect(await pg.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.1);
      } finally { await ctx.close(); }
    });
  }

  it('받는 동안 목록 자리는 남고, 못 받으면 자리를 접고 오류 글이 나온다', async () => {
    const { ctx, pg } = await open('/?t=%EC%95%84%EC%9D%B4%EB%94%94%EC%96%B4%C2%B7%EA%B8%B0%ED%9A%8D', 390);   // 폰은 주제를 골라야 목록이다(§110)
    try {
      await pg.locator('#list-wrap[aria-busy]').waitFor({ state: 'attached' });
      expect(await pg.locator('#list-box').evaluate((e) => (e as HTMLElement).getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(843);
      // 12/27 받는 동안 모습: A(기본 조건)는 서버 줄을 그대로 보이고 누를 수 있다, B(줄이 달라질 수 있는 때)는 회색 틀이라 못 누른다
      const sk = await pg.locator('#list-wrap').evaluate((e) => e.classList.contains('sk'));
      expect(await pg.locator('#list-wrap').isVisible()).toBe(true);
      expect(await pg.locator('#list-wrap').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe(sk ? 'none' : 'auto');
      await pg.waitForFunction(() => !document.querySelector('#list-wrap')?.hasAttribute('aria-busy') && document.querySelector('#list-wrap [data-mark]'));   // 서버 줄은 처음부터 있으니 스크립트 줄(찜 단추)을 기다린다
      await ctx.route('**/start/all.json', (r) => r.fulfill({ status: 500 }));
      await pg.reload();
      await pg.locator('#err').waitFor();
      expect(await pg.locator('#list-wrap').evaluate((e) => (e as HTMLElement).offsetHeight)).toBe(0);
      expect(await pg.locator('.find-more').evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThanOrEqual(844 - 1);   // 오류여도 목록 칸 높이는 그대로 — 분류 구역이 첫 화면으로 올라오지 않는다
      await ctx.unroute('**/start/all.json');
      await pg.locator('#retry').click();
      await pg.waitForFunction(() => !document.querySelector('#list-wrap')?.hasAttribute('aria-busy') && document.querySelector('#list-wrap [data-mark]'));
      expect(await pg.locator('#err').isVisible()).toBe(false);
    } finally { await ctx.close(); }
  });
  // 검수 작은 것 1(12/26 20:03): 3일 안 마감 줄 자리가 스크립트로 늦게 생겨 목록이 88px 내려갔다 — 서버가 그린 쪽에 처음부터 자리를 둔다
  for (const path of ['/', '/find/']) it(`${path} 스크립트가 돌기 전에도 3일 안 마감 줄 자리가 있다`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
    try {
      const pg = await ctx.newPage(); await pg.goto(base + path);
      expect(await pg.locator('#soon-row').evaluate((e) => (e as HTMLElement).offsetHeight)).toBeGreaterThan(40);
    } finally { await ctx.close(); }
  });
});
