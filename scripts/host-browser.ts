// SPEC §98 — 그냥 받으면 날짜가 비어 있는 주최 쪽과, 끝남 표시를 목록에만 다는 주최를 진짜 브라우저로 읽는다(수집 도구). 크롬 자리(CHROME_PATH)가 없으면 null.
import type { Browser, Page as Tab } from 'playwright-core';

export interface Rendered { status: number; url: string; html: string; rows: string[] }
const cut = <T>(x: Promise<T>, ms: number): Promise<T | null> => {
  let clock: ReturnType<typeof setTimeout>;
  return Promise.race([x.catch(() => null), new Promise<null>((ok) => { clock = setTimeout(() => ok(null), ms); })]).finally(() => clearTimeout(clock)); // 남은 시계가 회차를 붙잡지 않게
};

export async function openBrowser(): Promise<Browser | null> {
  const executablePath = process.env.CHROME_PATH;
  if (!executablePath) return null;
  try { return await (await import('playwright-core')).chromium.launch({ executablePath }); } catch { return null; }
}
const settle = async (tab: Tab) => { await tab.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}); await tab.waitForTimeout(400); };
const lines = async (tab: Tab): Promise<string[]> => (await tab.locator('tr,li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => t.length > 8 && t.length < 420);

/** 목록 단추를 눌러 글이 실린 목록을 본다. 우리 글 줄이 나올 때까지 여덟 쪽 */
async function listRows(tab: Tab, own: (row: string) => boolean): Promise<string[]> {
  const back = tab.locator('a,button').filter({ hasText: /^\s*(?:목록|목록으로|목록보기|리스트)\s*$/ }), n = await back.count();
  let hit = -1;
  for (let i = n - 1; i >= 0 && hit < 0; i--) if (await back.nth(i).isVisible().catch(() => false)) hit = i;
  const icon = tab.locator('[title="목록"],input[value="목록"],a:has(img[alt*="목록"])').first(); // 그림뿐인 목록 단추
  const go = hit >= 0 ? back.nth(hit) : (await icon.count()) ? icon : null;
  if (!go) return [];
  await go.click({ timeout: 4000 }).catch(() => go.evaluate((e) => { (e as HTMLElement).click(); }).catch(() => {}));
  await tab.waitForTimeout(600); await settle(tab);
  for (let k = 1; k <= 8; k++) {
    const mine = (await lines(tab)).filter(own);
    if (mine.length) return mine;
    const next = tab.locator('a,button').filter({ hasText: new RegExp(`^\\s*${k + 1}\\s*(?:페이지)?\\s*$`) }).last();
    if (!(await next.count())) return [];
    await next.click({ timeout: 3000 }).catch(() => {});
    await tab.waitForTimeout(700); await settle(tab);
  }
  return [];
}

export async function render(b: Browser, url: string, own: ((row: string) => boolean) | null): Promise<Rendered | null> {
  const box = await b.newContext({ ignoreHTTPSErrors: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' });
  try {
    return await cut((async () => {
      const tab = await box.newPage();
      tab.on('dialog', (d) => { d.accept().catch(() => {}); });
      await tab.route('**/*', (r) => (['font', 'media', 'image'].includes(r.request().resourceType()) ? r.abort() : r.continue()));
      const r = await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: 20_000 });
      await settle(tab);
      const page = { status: r?.status() ?? 0, url: tab.url(), html: (await Promise.all(tab.frames().map((f) => f.content().catch(() => '')))).join('\n') };
      return { ...page, rows: own ? (await cut(listRows(tab, own), 40_000)) ?? [] : [] };
    })(), 70_000);
  } finally { await box.close().catch(() => {}); }
}
