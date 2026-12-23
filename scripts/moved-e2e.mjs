// SPEC §69 눌러 보기 — 옛 공고를 저장해 둔 기기로 열어 저장·초안이 남은 쪽으로 옮겨지는지, 캘린더 줄을 누르면 기록이 가고 파일에 알림이 있는지 본다.
// 사용: node scripts/moved-e2e.mjs <주소> [사진 폴더]
import { chromium, webkit } from 'playwright-core';
import { readFileSync } from 'node:fs';

const base = (process.argv[2] ?? 'http://127.0.0.1:18091').replace(/\/$/, ''), shots = process.argv[3];
const moved = JSON.parse(readFileSync('data/moved.json', 'utf8'));
const L = new Map(JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.map((l) => [l.slug, l]));
const soon = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
const [old, { to }] = Object.entries(moved).find(([, m]) => L.get(m.to).deadline > soon && L.get(m.to).category === '공모전');
let bad = 0;
const ok = (name, v, got = '') => { if (!v) bad++; console.log(`${v ? '됨' : '안 됨'} · ${name}${v ? '' : ` · ${got}`}`); };
for (const [kind, engine, width] of [['폰', webkit, 390], ['PC', chromium, 1280]]) {
  const browser = await engine.launch(kind === 'PC' && process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, acceptDownloads: true });
  await ctx.setExtraHTTPHeaders({ 'x-gk-test': '1' });
  const page = await ctx.newPage(), errors = [], hits = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (r.url().includes('/intent/')) hits.push(new URL(r.url()).pathname); });
  await page.goto(`${base}/about/`);
  await page.evaluate(([a, b]) => { localStorage.clear(); localStorage.setItem('gk_saved', JSON.stringify([a])); localStorage.setItem(`gk_draft:${a}`, JSON.stringify({ slug: a, idea: '바다', sections: [], updatedAt: new Date().toISOString() })); }, [old, to]);
  await page.goto(`${base}/me/`);
  await page.waitForFunction((b) => localStorage.getItem('gk_saved') === JSON.stringify([b]), to, { timeout: 8000 }).catch(() => {});
  ok(`${kind} 저장 목록이 옮겨짐`, (await page.evaluate(() => localStorage.getItem('gk_saved'))) === JSON.stringify([to]));
  ok(`${kind} 쓰던 초안이 옮겨짐`, await page.evaluate((b) => JSON.parse(localStorage.getItem(`gk_draft:${b}`) ?? '{}').slug === b, to));
  const link = page.locator(`#saved a[href*="${to}"]`).first();
  await link.waitFor({ timeout: 8000 }).catch(() => {});
  ok(`${kind} 내 정보에 남은 공고가 보임`, await link.isVisible().catch(() => false));
  if (shots) await page.screenshot({ path: `${shots}/${kind}-내정보.png` });
  await page.goto(`${base}/g/${to}/`);
  ok(`${kind} 상세의 저장 단추가 켜져 있음`, (await page.locator('#save-btn').getAttribute('aria-pressed')) === 'true');
  const row = page.locator('#cal-add');
  await row.scrollIntoViewIfNeeded();
  if (shots) await page.screenshot({ path: `${shots}/${kind}-상세-캘린더줄.png` });
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), row.click().then(() => page.locator('.cal-pick [data-cal=file]').click())]);
  const text = file ? readFileSync(await file.path(), 'utf8') : '';
  ok(`${kind} 파일에 7일 전과 1일 전 알림`, text.includes('TRIGGER:-P6DT15H') && text.includes('TRIGGER:-PT15H'), text.slice(0, 80));
  await page.waitForTimeout(300);
  ok(`${kind} 누른 것이 한 번 기록됨`, hits.filter((h) => h === `/intent/cal/add/${to}`).length === 1, hits.join(' '));
  ok(`${kind} 오류 없음`, !errors.length, errors.join(' | '));
  await browser.close();
}
console.log(`본 공고: ${old} → ${to}`);
process.exit(bad ? 1 : 0);
