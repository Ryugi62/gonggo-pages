import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { homedir } from 'node:os';
import { chromium, type Browser } from 'playwright-core';

// U9 ② — 웹 첫 화면(390×844) 높이 안에 처음 보이는 누를 것 ≤3(count.py와 같은 셈: a·button·input·select·textarea·[role=button|tab|link]·[tabindex], 크기>0·숨김 아님, top<844 && bottom>0).
// 「분류별로 보기」 묶음은 첫 화면 밖(스크롤해야 보임)으로 — 지우지 않고 아래에 남는다.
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

const COUNT_JS = `() => {
  const v = [...document.querySelectorAll('a,button,input,select,textarea,[role=button],[role=tab],[role=link],[tabindex]')].filter((e) => {
    const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
  });
  const fold = v.filter((e) => { const r = e.getBoundingClientRect(); return r.top < 844 && r.bottom > 0; });
  const more = document.querySelector('.home-more');
  return { fold: fold.map((e) => (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20)), total: v.length, moreTop: more ? more.getBoundingClientRect().top : null };
}`;

describe('U9 ② 웹 첫 화면 누를 것', () => {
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

  it('첫 화면 높이 안 누를 것 ≤3 · 분류 묶음 머리는 844 밖 · 묶음은 문서에 남는다', async () => {
    const ctx = await browser!.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    const pg = await ctx.newPage();
    await pg.goto(`${base}/index.html`); await pg.waitForTimeout(600);
    const r = await pg.evaluate(`(${COUNT_JS})()`) as { fold: string[]; total: number; moreTop: number | null };
    await ctx.close();
    expect(r.fold, r.fold.join(' | ')).toHaveLength(3);
    expect(r.fold.length).toBeLessThanOrEqual(3);
    expect(r.moreTop).not.toBeNull();
    expect(r.moreTop!).toBeGreaterThanOrEqual(844);
    expect(r.total).toBeGreaterThan(10);
  });
});
