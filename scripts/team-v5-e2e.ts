// §52 v5 팀 조건·아이디어 한 줄·팀 카드 실브라우저 실측(team-e2e.ts와 같은 틀)
// 팀원 찾기 실브라우저 실측 — 실제 API(루프백 임의 포트) + dist 정적 서빙 + /api/team/ 프록시, 두 사람(브라우저 컨텍스트 2개)이 등록 → 모집 → 요청 → 수락 → 링크 공개를 화면으로 끝까지.
// 사용: DEPLOY_TARGET=aws npm run build 뒤 `node scripts/team-e2e.ts <캡처폴더>`  (SPEC §51 AC-258)
import { chromium } from 'playwright-core';
import { createServer, request as httpRequest } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { createApp } from '../deploy/api/src/app.mjs';
import { createStore } from '../deploy/api/src/store.mjs';

const out = process.argv[2] ?? '/tmp/team-e2e';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME_PATH ?? `${homedir()}/Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;

const api = createServer(createApp({ store: createStore(join(mkdtempSync(join(tmpdir(), 'team-e2e-')), 'team.json')) }));
await new Promise<void>((r) => api.listen(0, '127.0.0.1', () => r()));
const apiPort = (api.address() as any).port;
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
const web = createServer((req, res) => {
  if (req.url!.startsWith('/api/team/')) {
    const p = httpRequest({ host: '127.0.0.1', port: apiPort, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode!, r.headers); r.pipe(res); });
    req.pipe(p); return;
  }
  let f = join('dist', new URL(req.url!, 'http://x').pathname);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise<void>((r) => web.listen(0, '127.0.0.1', () => r()));
const base = `http://127.0.0.1:${(web.address() as any).port}`;

const results: string[] = []; let bad = 0;
const check = (name: string, ok: boolean, extra = '') => { results.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`); if (!ok) bad++; };

const browser = await chromium.launch({ executablePath: exe });
const ctxOpts = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const a = await (await browser.newContext(ctxOpts)).newPage();
const c = await (await browser.newContext(ctxOpts)).newPage();
for (const [n, pg] of [['A', a], ['C', c]] as const) pg.on('pageerror', (e) => check(`${n} 콘솔 오류 없음`, false, e.message));


async function register(pg: typeof a, nick: string, field: string, chat: string, prefs: { meet?: string; region?: string; grade?: string; mix?: string; gender?: string }, award?: string) {
  await pg.goto(`${base}/team/me/`);
  await pg.waitForSelector('#form:not([hidden])');
  await pg.fill('#nick', nick);
  await pg.locator(`input[name="field"][value="${field}"]`).check();
  if (award) { await pg.click('#add-award'); await pg.fill('.tm-award:not([hidden]) .aw-title', award); }
  await pg.fill('#chat', chat);
    await pg.locator('#prefs > summary').click();
  for (const [k, v] of Object.entries(prefs)) {
    if (k === 'region') await pg.locator('#reg > summary').click();
    if (k === 'gender') { await pg.locator('#gender-on').check(); await pg.locator(`.tm-pick[data-key="gender"] .tm-pc[data-v="${v}"]`).click(); }
    else await pg.locator(`.tm-pick[data-key="${k}"] .tm-pc[data-v="${v}"]`).click();
  }
  await pg.locator('#consent').check();
  await pg.click('#save');
  await pg.waitForURL('**/team/');
}
const toastText = async (pg: typeof a) => (await pg.locator('#toast').textContent()) ?? '';

// 성별 토글은 켜고 성별을 안 고르면 저장이 막힌다
await c.goto(`${base}/team/me/`);
await c.waitForSelector('#form:not([hidden])');
check('성별 토글은 기본 꺼짐', !(await c.locator('#gender-on').isChecked()));
check('성별 칩은 토글 전 비활성', await c.locator('#gender-pick .tm-pc').first().isDisabled());
await c.fill('#nick', '디자이너'); await c.locator('input[name="field"][value="디자인"]').check(); await c.fill('#chat', 'https://open.kakao.com/o/v5Des1'); await c.locator('#consent').check();
await c.locator('#prefs > summary').click();
await c.locator('#gender-on').check();
check('성별 켜고 안 고르면 저장 비활성', await c.locator('#save').isDisabled());
await c.screenshot({ path: `${out}/p1-prefs-gender.png` });

await register(c, '디자이너', '디자인', 'https://open.kakao.com/o/v5Des1', { meet: '대면', region: '경남', grade: '3학년', mix: '섞어서', gender: '여' }, '공모전 대상');
await register(a, '기획자', '기획', 'https://open.kakao.com/o/v5Plan1', { meet: '대면', region: '경남', mix: '섞어서', gender: '남' });
// 저장된 조건이 다시 열면 그대로
await c.goto(`${base}/team/me/`);
await c.waitForSelector('#form:not([hidden])');
check('저장한 조건이 되살아난다(지역 경남·성별 여)', (await c.locator('.tm-pick[data-key="region"] .tm-pc[aria-pressed="true"]').textContent()) === '경남' && (await c.locator('.tm-pick[data-key="gender"] .tm-pc[aria-pressed="true"]').textContent()) === '여');
await c.screenshot({ path: `${out}/p2-prefs-saved.png`, fullPage: true });

// A: 필요 분야 + 아이디어 한 줄 → 후보(조건 칩)
await a.waitForSelector('#need:not([hidden])');
check('아이디어 입력 라벨', ((await a.locator('.tm-idea-f span').textContent()) ?? '').includes('아이디어 한 줄 (선택)'));
await a.locator('input[name="need"][value="디자인"]').check();
await a.fill('#idea', '동네 소상공인 가격 비교');
await a.screenshot({ path: `${out}/p3-need-idea.png` });
await a.click('#cta');
await a.waitForSelector('#cands:not([hidden])');
const cardText = (await a.locator('#cands').textContent()) ?? '';
check('후보 카드에 조건 칩(대면·경남·3학년)', ['대면', '경남', '3학년'].every((t) => cardText.includes(t)));
check('성비 선호를 고른 A에게는 공개 성별 「여」 칩', ((await a.locator('#cands .tm-pchips').first().textContent()) ?? '').split(' · ').includes('여'));
check('후보 머리에 내 아이디어', ((await a.locator('#idea-line').textContent()) ?? '').includes('동네 소상공인 가격 비교'));
check('이유에 같은 지역(경남)', cardText.includes('같은 지역(경남)'));
await a.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {});
await a.screenshot({ path: `${out}/p4-cands-chips.png` });
await a.locator('#cands .tm-main').first().click();
await a.waitForFunction(() => document.getElementById('toast')!.textContent!.includes('요청을 보냈어요'));

// C: 받은 요청에 아이디어, 수락 → 팀 카드
await c.goto(`${base}/team/?g=syntax-summit-aa9fb366#reqs`);   // 공고를 고르고 들어온 경우
await c.waitForSelector('#inbox:not([hidden])');
check('받은 요청 카드에 아이디어', ((await c.locator('#inbox .tm-idea').first().textContent()) ?? '').includes('동네 소상공인 가격 비교'));
await c.getByRole('button', { name: '수락하기' }).click();
await c.waitForSelector('#inbox .tm-chat');
const cardBtn = c.locator('#inbox .tm-sub', { hasText: '지금까지 정한 것 정리' });
check('수락 뒤 「지금까지 정한 것 정리」 버튼', await cardBtn.isVisible());
await cardBtn.click();
await c.waitForTimeout(400);
check('팀 카드 시트가 열린다', await c.locator('#card-sheet').isVisible());
const prev = (await c.locator('#card-prev').textContent()) ?? '';
check('팀 카드: 두 사람 역할·아이디어·준비 틀 링크', prev.includes('디자이너') && prev.includes('기획자') && prev.includes('아이디어: 동네 소상공인 가격 비교') && prev.includes('준비 틀:') && prev.includes('공고: Syntax Summit') && prev.includes('/start/frame/?g=syntax-summit-aa9fb366'));
check('팀 카드에 오픈채팅 링크·연락처 없음', !prev.includes('open.kakao.com'));
await c.screenshot({ path: `${out}/p5-team-card.png` });
await c.click('#card-copy');
await c.waitForFunction(() => /복사/.test(document.getElementById('toast')!.textContent ?? ''));
check('복사 → 토스트', true);
check('시트 버튼은 닫기·팀 카드 복사하기 두 개', (await c.locator('.card-acts button').allTextContents()).join('|') === '닫기|팀 카드 복사하기');
// 공유: share 없으면 복사로
await c.evaluate(() => { (navigator as any).share = undefined; });
await c.click('#card-share');
await c.waitForFunction(() => /복사/.test(document.getElementById('toast')!.textContent ?? ''));
check('navigator.share 없으면 복사로 대체', true);
await c.evaluate(() => { (window as any).__shared = null; (navigator as any).share = async (d: any) => { (window as any).__shared = d.text; }; });
await c.click('#card-share');
await c.waitForFunction(() => (window as any).__shared);
check('navigator.share가 있으면 공유 시트에 카드 글', ((await c.evaluate(() => (window as any).__shared)) as string).includes('[공고콕 팀 카드]'));
await c.click('#card-close');
check('닫기 → 시트 닫힘', !(await c.locator('#card-sheet').isVisible()));

for (const [n, pg] of [['A', a], ['C', c]] as const) check(`${n} 가로 넘침 없음`, await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await browser.close();
await new Promise((r) => web.close(r)); await new Promise((r) => api.close(r));
console.log(results.join('\n')); console.log(`== 통과 ${results.length - bad} · 실패 ${bad}`);
process.exit(bad ? 1 : 0);
