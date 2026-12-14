import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { homedir } from 'node:os';
import { chromium, type Browser } from 'playwright-core';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen } from '../../src/domain/freshness.ts';
import { withBridgeSrc } from '../../src/domain/bridge.ts';
import { prepFrameLink } from '../../src/domain/tossLink.ts';

const DIST = join(process.cwd(), 'dist');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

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

const data = JSON.parse(readFileSync('data/listings.json', 'utf8'));
const T = buildDay();
const HM = buildTime();
const openListing = data.listings.find((l: any) => isOpen(l, T, HM) && existsSync(`dist/g/${l.slug}/index.html`));
const closedListing = data.listings.find((l: any) => l.deadline && !isOpen(l, T, HM) && existsSync(`dist/g/${l.slug}/index.html`));

describe('SPEC §58 dist — 상세 첫 화면 미끼 카드 및 모바일/PC 분기', () => {
  let srv: Server;
  let browser: Browser | null = null;
  let base = '';
  const exe = chromePath();
  const capturedIntents: string[] = [];

  beforeAll(async () => {
    srv = createServer((req, res) => {
      const rawUrl = req.url ?? '/';
      if (rawUrl.startsWith('/intent/')) {
        capturedIntents.push(rawUrl);
        res.statusCode = 204;
        res.end();
        return;
      }
      let p = decodeURIComponent(rawUrl.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = join(DIST, p);
      if (!f.startsWith(DIST) || !existsSync(f)) {
        res.statusCode = 404;
        res.end('not found');
        return;
      }
      res.setHeader('content-type', MIME[extname(f)] ?? 'application/octet-stream');
      res.end(readFileSync(f));
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
    if (exe) browser = await chromium.launch({ executablePath: exe });
  });

  afterAll(async () => {
    await browser?.close();
    srv.close();
  });

  it('AC-58-1/2: 열린 상세에는 미끼 카드·CTA·로컬 SVG QR 존재(가격 0), 마감 상세에는 미끼 카드 없음', () => {
    expect(openListing).toBeTruthy();
    const openHtml = readFileSync(`dist/g/${openListing.slug}/index.html`, 'utf8');
    expect(openHtml).toContain('data-bridge-card');
    expect(openHtml).not.toContain('data-bridge-card="closed"');
    expect(openHtml).toContain('토스에서 전체 초안 무료 1회 받기');
    expect(openHtml).toContain('id="bridge-qr-modal"');
    expect(openHtml).toContain('id="bridge-qr-svg"');
    expect(openHtml).not.toMatch(/4,?895|9,?900|19,?900|49,?000/);

    if (closedListing) {
      const closedHtml = readFileSync(`dist/g/${closedListing.slug}/index.html`, 'utf8');
      expect(closedHtml).not.toMatch(/data-bridge-card(?!="closed")/); // 열린 상세 카드(§58)는 마감 상세에 없다 — 마감 카드(§61)는 data-bridge-card="closed"
      expect(closedHtml.match(/data-bridge-card="closed"/g)?.length).toBe(1);
    }
  });

  it('AC-58-4: PC UA에서 CTA 클릭 시 QR 모달이 열리고 SVG가 보이며 intent에 device=pc&page=detail 기록', async () => {
    expect(exe).not.toBeNull();
    capturedIntents.length = 0;
    const ctx = await browser!.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    });
    const pg = await ctx.newPage();
    await pg.goto(`${base}/g/${openListing.slug}/?gk_test=1`, { waitUntil: 'networkidle' });

    const modalHiddenBefore = await pg.locator('#bridge-qr-modal').isHidden();
    expect(modalHiddenBefore).toBe(true);

    await pg.locator('[data-bridge-cta]').click();
    await pg.waitForTimeout(300);

    const modalVisibleAfter = await pg.locator('#bridge-qr-modal').isVisible();
    expect(modalVisibleAfter).toBe(true);
    const svgCount = await pg.locator('#bridge-qr-svg svg').count();
    expect(svgCount).toBe(1);
    const modalText = await pg.locator('#bridge-qr-modal').textContent();
    expect(modalText).toContain('폰 카메라로 찍으면 토스 앱에서 이 공고 AI 초안 1회 무료 생성');

    // 닫기 버튼으로 닫힘 확인
    await pg.locator('[data-bridge-close]').click();
    expect(await pg.locator('#bridge-qr-modal').isHidden()).toBe(true);

    expect(capturedIntents.some((u) => u.includes('/intent/app-card') && u.includes('action=qr_open') && u.includes('device=pc') && u.includes('page=detail') && u.includes('gk_test=1'))).toBe(true);
    await ctx.close();
  });

  it('AC-58-3: 모바일 UA에서 CTA 클릭 시 QR 모달을 띄우지 않고 intent에 device=mobile&page=detail 기록', async () => {
    expect(exe).not.toBeNull();
    capturedIntents.length = 0;
    const ctx = await browser!.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    });
    const pg = await ctx.newPage();
    // Prevent actual external navigation in test
    await pg.addInitScript(() => {
      (window as any).__openedUrl = null;
      window.open = ((u?: string | URL) => { (window as any).__openedUrl = String(u ?? ''); return {} as Window; }) as typeof window.open;
    });
    await pg.goto(`${base}/g/${openListing.slug}/?gk_test=1`, { waitUntil: 'networkidle' });

    await pg.locator('[data-bridge-cta]').click();
    await pg.waitForTimeout(300);

    expect(await pg.locator('#bridge-qr-modal').isHidden()).toBe(true);
    const opened = await pg.evaluate(() => (window as any).__openedUrl as string | null);
    expect(opened).toMatch(/^https:\/\/(minion\.toss\.im|toss\.onelink\.me)\//);
    expect(capturedIntents.some((u) => u.includes('/intent/app-card') && u.includes('action=cta_click') && u.includes('device=mobile') && u.includes('page=detail') && u.includes('gk_test=1'))).toBe(true);
    await ctx.close();
  });
});

// SPEC §61 — 마감 상세 앱 문 카드 + 유입원
describe('SPEC §61 dist — 마감 상세 카드·유입원', () => {
  let srv: Server;
  let browser: Browser | null = null;
  let base = '';
  const exe = chromePath();
  const intents: string[] = [];
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

  beforeAll(async () => {
    srv = createServer((req, res) => {
      const rawUrl = req.url ?? '/';
      if (rawUrl.startsWith('/intent/')) { intents.push(rawUrl); res.statusCode = 204; res.end(); return; }
      let p = decodeURIComponent(rawUrl.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = join(DIST, p);
      if (!f.startsWith(DIST) || !existsSync(f)) { res.statusCode = 404; res.end('not found'); return; }
      res.setHeader('content-type', MIME[extname(f)] ?? 'application/octet-stream');
      res.end(readFileSync(f));
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
    if (exe) browser = await chromium.launch({ executablePath: exe });
  });
  afterAll(async () => { await browser?.close(); srv.close(); });

  it('AC-61-1: 마감 상세 100%에 마감 카드 1개 — 제목·한 줄·CTA, 가격 0, 열린 상세엔 없음', () => {
    const closed = data.listings.filter((l: any) => l.deadline && !isOpen(l, T, HM) && existsSync(`dist/g/${l.slug}/index.html`));
    expect(closed.length).toBeGreaterThan(0);
    for (const l of closed) {
      const h = readFileSync(`dist/g/${l.slug}/index.html`, 'utf8');
      expect(h.match(/data-bridge-card="closed"/g)?.length, l.slug).toBe(1);
      expect(h).toMatch(/조건에 맞는 (공모전|해커톤|지원사업|장학|대외활동)만 골라 보기/); // 5차: 분류 낱말 하나로
      expect(h).not.toContain('aria-label="토스에서 열기"'); // 6차: 화면 낭독기도 보이는 제목 그대로
      expect(h).toMatch(/>지금 낼 수 있는 (공모전|해커톤|지원사업|장학|대외활동)<\/h2>/); // 「비슷한」 약속 제거(선정 규칙과 어긋남)
      // 12/15 검수: 비슷한 대회 목록이 카드보다 위(첫 화면에 대안), 원문 링크는 한 번(끝난 원문 행), QR 모달은 마감용 문구
      expect(h.indexOf('id="rel-h"'), l.slug).toBeLessThan(h.indexOf('data-bridge-card="closed"'));
      expect(h, l.slug).not.toContain('class="tl fit-src"');
      expect(h, l.slug).not.toContain('class="fit-acts"'); // 빈 도구 줄(빈 틈) 0
      expect(h, l.slug).not.toContain('심사에서 보는 4가지 먼저 보기');
      expect(h, l.slug).not.toMatch(/\.fit-badge\.no\{[^}]*var\(--no/); // 9차 r1: 마감 배지 빨강 규칙 0(회색)
      expect(h, l.slug).not.toContain('u1F3C6'); // 8차 r3: 마감 상세엔 트로피 없음(9차: 돋보기)
      expect(h, l.slug).not.toContain('원문은 그대로 볼 수 있어요'); // 8차 r3: 바깥 사이트 약속 금지
      if (h.includes('id="elig-q"')) expect(h.indexOf('data-bridge-card="closed"'), l.slug).toBeLessThan(h.indexOf('id="elig-q"')); // 6차 r1: 앱 문 → 끝난 원문 → 인용
      expect(h, l.slug).not.toContain('마감 임박 공고를 앱에서도 봐요'); // 4차 r3: 앱 문 두 곳 같은 말 // 2차 검수: 마감 공고엔 심사 읽기 없음
      expect(h, l.slug).not.toContain('u1F50E'); // 2차 검수: 없는 3D 이모지(깨진 그림)
      const modal = h.slice(h.indexOf('id="bridge-qr-modal"'), h.indexOf('id="bridge-qr-svg"'));
      expect(modal, l.slug).toMatch(/조건에 맞는 (공모전|해커톤|지원사업|장학|대외활동)만 골라 보기/);
      expect(modal, l.slug).not.toMatch(/초안|무료/);
      const from = h.indexOf('data-bridge-card="closed"');
      const card = h.slice(from, h.indexOf('</section>', from));
      expect(card).toContain('조건을 고르면'); expect(card).not.toMatch(/\d+건/); // 7차: 숫자는 하단 버튼에만
      expect(card).not.toMatch(/4,?895|9,?900|무료|\d,\d{3}원/);
    }
    const open = readFileSync(`dist/g/${openListing.slug}/index.html`, 'utf8');
    expect(open).not.toContain('data-bridge-card="closed"');
  });

  it('앱 문 스크립트는 정적 /door.js — /pro/는 스크립트 0, 상세 HTML엔 한 줄 참조뿐', () => {
    const js = readFileSync('dist/door.js', 'utf8');
    expect(js).toContain('gk_ch');
    expect(js).toContain('toss.onelink.me');
    expect(js).toContain('(^|\\\\.)naver');
    expect(readFileSync('dist/pro/index.html', 'utf8')).not.toContain('door.js');
    const h = readFileSync(`dist/g/${closedListing.slug}/index.html`, 'utf8');
    expect(h.match(/door\.js/g)?.length).toBe(1);
    expect(h).not.toContain('toss.onelink.me\'');
  });

  it('AC-61-1(12/15 검수 개정): 카드는 「지금 낼 수 있는 비슷한 대회」 목록 아래 — 첫 화면에 대안 먼저', () => {
    const h = readFileSync(`dist/g/${closedListing.slug}/index.html`, 'utf8');
    const iCard = h.indexOf('data-bridge-card="closed"');
    const iRel = h.indexOf('id="rel-h"');
    expect(iCard).toBeGreaterThan(0);
    expect(iCard).toBeGreaterThan(iRel);
  });

  it('AC-61-2·3: 네이버 착지 → 카드 노출 비콘 1회(src=naver) → 클릭 비콘 src=naver · 이동 링크 쿼리 src=web_closed&ch=naver', async () => {
    expect(exe).not.toBeNull();
    intents.length = 0;
    const ctx = await browser!.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, userAgent: IPHONE });
    const pg = await ctx.newPage();
    await pg.addInitScript(() => {
      (window as any).__opened = null;
      window.open = ((u?: string | URL) => { (window as any).__opened = String(u ?? ''); return {} as Window; }) as typeof window.open;
    });
    await pg.goto(`${base}/g/${closedListing.slug}/?gk_test=1`, { waitUntil: 'networkidle', referer: 'https://m.search.naver.com/search.naver?query=x' });
    await pg.locator('[data-bridge-card="closed"]').scrollIntoViewIfNeeded(); // 4차 r3: 카드는 대안·인용 아래 — 보일 때 1회
    await pg.waitForTimeout(600);
    const views = intents.filter((u) => u.includes('action=card_view'));
    expect(views.length).toBe(1);
    expect(views[0]).toContain('page=closed');
    expect(views[0]).toContain('src=naver');
    await pg.locator('[data-bridge-card="closed"] [data-bridge-cta]').click();
    await pg.waitForTimeout(300);
    const click = intents.find((u) => u.includes('action=cta_click'));
    expect(click).toContain('page=closed');
    expect(click).toContain('src=naver');
    const opened = (await pg.evaluate(() => (window as any).__opened as string)) ?? '';
    const dl = new URL(opened).searchParams.get('deep_link_value') ?? '';
    expect(dl).toContain('src=web_closed&ch=naver');
    // 사이트 안 이동 뒤에도 처음 유입원 유지(세션)
    await pg.goto(`${base}/g/${closedListing.slug}/?gk_test=1`, { waitUntil: 'networkidle', referer: `${base}/` });
    await pg.waitForTimeout(400);
    expect(intents.filter((u) => u.includes('action=card_view')).pop()).toContain('src=naver');
    await ctx.close();
  });

  it('AC-61-1: PC는 §58 QR 모달 재사용(qr_open page=closed)', async () => {
    expect(exe).not.toBeNull();
    intents.length = 0;
    const ctx = await browser!.newContext({ viewport: { width: 1280, height: 800 } });
    const pg = await ctx.newPage();
    await pg.goto(`${base}/g/${closedListing.slug}/?gk_test=1`, { waitUntil: 'networkidle' });
    await pg.locator('[data-bridge-card="closed"] [data-bridge-cta]').click();
    await pg.waitForTimeout(300);
    expect(await pg.locator('#bridge-qr-modal').isVisible()).toBe(true);
    expect(await pg.locator('#bridge-qr-svg svg').count()).toBe(1);
    expect(intents.some((u) => u.includes('action=qr_open') && u.includes('page=closed') && u.includes('src=direct'))).toBe(true);
    expect(ctx.pages().length, 'PC 클릭은 QR만 — 새 탭 0(12/15 Aside 재검수 r3 지적 확인)').toBe(1);
    await ctx.close();
  });

  it('기존 문(더 보기 행)도 유입원을 싣는다: 비콘 src=google, 링크는 onelink이면 쿼리 포함', async () => {
    expect(exe).not.toBeNull();
    intents.length = 0;
    const ctx = await browser!.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, userAgent: IPHONE });
    const pg = await ctx.newPage();
    await pg.goto(`${base}/g/${openListing.slug}/?gk_test=1`, { waitUntil: 'networkidle', referer: 'https://www.google.com/' });
    await pg.evaluate(() => { document.addEventListener('click', (e) => e.preventDefault()); });
    const door = pg.locator('details.more-door a[data-intent="/intent/app-card"]');
    await pg.evaluate(() => { (document.querySelector('details.more-door') as HTMLDetailsElement).open = true; });
    await door.click();
    await pg.waitForTimeout(300);
    expect(intents.some((u) => u.includes('action=cta_click') && u.includes('page=detail') && u.includes('src=google'))).toBe(true);
    // 인라인 문 스크립트(Layout, /pro/ 번들 0 때문)와 도메인 withBridgeSrc가 같은 결과를 낸다
    const onelink = prepFrameLink('x-1', new Set(['x-1']));
    await door.evaluate((a, h) => a.setAttribute('href', h), onelink);
    await door.click();
    expect((await door.getAttribute('href')) ?? '').toBe(withBridgeSrc(onelink, 'detail', 'google'));
    const href = (await door.getAttribute('href')) ?? '';
    if (href.includes('toss.onelink.me')) expect(decodeURIComponent(href)).toContain('src=web_detail&ch=google');
    else expect(href).toMatch(/^https:\/\/minion\.toss\.im\//);
    await ctx.close();
  });
});
