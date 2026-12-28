import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { homedir } from 'node:os';
import { chromium, type Browser } from 'playwright-core';

// §64 홈에서 대회명을 직접 찾아 비교하고 이전 화면으로 돌아올 수 있다.
const DIST = join(process.cwd(), 'dist');
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' };

const chromePath = (): string | null => {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH; // CI(§60 매일 공급) — 워크플로가 playwright-core로 설치한 크롬 경로
  const root = join(homedir(), 'Library/Caches/ms-playwright');
  if (!existsSync(root)) return null;
  for (const d of readdirSync(root).filter((n) => n.startsWith('chromium_headless_shell')).sort().reverse()) {
    const p = join(root, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell');
    if (existsSync(p)) return p;
  }
  return null;
};

describe('§64 웹 첫 화면 탐색', () => {
  let srv: Server; let browser: Browser | null = null; let base = '';
  const exe = chromePath();
  beforeAll(async () => {
    srv = createServer((req, res) => {
      let p = decodeURIComponent((req.url ?? '/').split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = join(DIST, p);
      if (!f.startsWith(DIST) || !existsSync(f)) { res.statusCode = 404; res.end('x'); return; }
      res.setHeader('content-type', MIME[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f));
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
    if (exe) browser = await chromium.launch({ executablePath: exe });
  });
  afterAll(async () => { await browser?.close(); srv.close(); });

  it('크롬이 있어야 잰다(없으면 이 시험은 실패 — 건너뛰지 않는다)', () => { expect(exe).not.toBeNull(); });

  it('390×844에서 설정 없이 주제와 큰 칸, 공고 줄이 보이고 검색을 바로 쓴다', async () => {
    const ctx = await browser!.newContext({viewport:{width:390,height:844}, isMobile:true,hasTouch:true});
    await ctx.route('**/*', r => r.request().url().startsWith(base+'/') ? r.continue() : r.abort());
    try {
      const pg = await ctx.newPage();
      await pg.goto(base+'/');
      // 12/28 새 틀(§110): 폰 첫 화면은 주제마다 큰 칸 하나와 줄 셋. 찾기와 주제 줄, 큰 칸, 첫 줄이 첫 화면 안에 있다
      const home=pg.locator('#home-view a.row.nr'), rows=pg.locator('#list-wrap a.row.nr');
      for (const el of [pg.locator('#q'),pg.locator('#jp a').first(),pg.locator('#home-view .cd').first(),home.nth(0),home.nth(1)]) {
        const box=await el.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.y+box!.height).toBeLessThanOrEqual(844);
      }
      expect(await pg.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
      expect(await home.count()).toBeGreaterThan(10);
      await pg.locator('#q').fill('영상');
      await rows.nth(2).waitFor();
      expect((await rows.first().boundingBox())!.width).toBeGreaterThan(340);   // 옛 .list 격자와 겹쳐 232로 좁아진 적이 있다
      await pg.locator('#q').fill('존재하지않는조건QX709');
      await pg.locator('#empty').waitFor();
      expect(await rows.count()).toBe(0);
      await pg.locator('#q').fill('');
      await home.first().waitFor();
    } finally {await ctx.close();}
  });
});
