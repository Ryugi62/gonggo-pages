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

async function register(pg: typeof a, nick: string, field: string, chat: string, award?: string) {
  await pg.goto(`${base}/team/me/`);
  await pg.waitForSelector('#form:not([hidden])');
  await pg.fill('#nick', nick);
  await pg.locator(`input[name="field"][value="${field}"]`).check();
  if (award) { await pg.click('#add-award'); await pg.fill('.tm-award:not([hidden]) .aw-title', award); }
  await pg.fill('#chat', chat);
  check(`${nick} 동의 전 저장 비활성`, await pg.locator('#save').isDisabled());
  await pg.locator('#consent').check();
  check(`${nick} 동의 뒤 저장 활성`, await pg.locator('#save').isEnabled());
  await pg.click('#save');
  await pg.waitForURL('**/team/');
}

const toastText = async (pg: typeof a) => (await pg.locator('#toast').textContent()) ?? '';

await register(c, '개발왕', '개발', 'https://open.kakao.com/o/e2eDev1', '해커톤 장려');
await register(a, '기획자', '기획', 'https://open.kakao.com/o/e2ePlan1');

// A: 필요 분야(개발) → 후보
await a.waitForSelector('#need:not([hidden])');
check('A 분야 고르기 전 「후보 보기」 비활성', await a.locator('#cta').isDisabled());
await a.locator('input[name="need"][value="개발"]').check();
await a.waitForTimeout(400); // 선택 전환(0.15초)이 끝난 뒤 찍는다
await a.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await a.screenshot({ path: `${out}/1-need.png` });
await a.click('#cta');
await a.waitForSelector('#cands:not([hidden])');
check('후보에 개발왕이 보인다', (await a.locator('#cands').textContent())!.includes('개발왕'));
check('후보 화면 어디에도 오픈채팅 링크가 없다(수락 전)', !(await a.content()).includes('e2eDev1'));
check('자기기재 수상 표시', (await a.locator('#cands').textContent())!.includes('직접 적음'));
await a.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await a.screenshot({ path: `${out}/2-cands.png` });

// A: 요청
await a.locator('#cands .tm-main').first().click();
await a.waitForFunction(() => document.getElementById('toast')!.textContent!.includes('요청을 보냈어요'));
check('요청 뒤 카드: 상태 「요청했어요」 + 「요청 취소」 버튼', ((await a.locator('#cands .tm-st').first().textContent()) ?? '').startsWith('요청했어요') && (await a.locator('#cands .tm-main').first().textContent()) === '요청 취소');
await a.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await a.screenshot({ path: `${out}/3-requested.png` });

// C: 요청함에서 수락(C는 모집이 없어도 요청함이 열린다)
await c.goto(`${base}/team/#reqs`);
await c.waitForSelector('#inbox:not([hidden])');
check('C 받은 요청에 기획자', (await c.locator('#inbox').textContent())!.includes('기획자'));
check('수락 전 C 화면에도 링크 없음', !(await c.content()).includes('e2ePlan1'));
check('탭 배지에 받은 요청 1', (await c.locator('#req-count').textContent()) === '1');
await c.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await c.screenshot({ path: `${out}/4-inbox.png` });
await c.getByRole('button', { name: '수락하기' }).click();
await c.waitForSelector('#inbox .tm-chat');
check('수락 뒤 C에게 기획자 링크', (await c.locator('#inbox .tm-chat').getAttribute('href')) === 'https://open.kakao.com/o/e2ePlan1');
await c.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await c.screenshot({ path: `${out}/5-accepted.png` });

// A: 보낸 요청에서 링크
await a.goto(`${base}/team/#reqs`);
await a.waitForSelector('#outbox:not([hidden])');
await a.waitForSelector('#outbox .tm-chat');
check('수락 뒤 A에게 개발왕 링크', (await a.locator('#outbox .tm-chat').getAttribute('href')) === 'https://open.kakao.com/o/e2eDev1');
check('링크는 새 창·noreferrer', (await a.locator('#outbox .tm-chat').getAttribute('rel')) === 'noopener noreferrer');

// A: 차단 → 후보에서 사라짐
await a.goto(`${base}/team/`);
await a.waitForSelector('#cands:not([hidden])');
await a.locator('#cands .tm-more-btn').first().click();
check('차단·신고 시트가 열린다', await a.locator('#sheet').isVisible());
await a.waitForTimeout(400); // 시트 올라오는 애니메이션(0.2초)이 끝난 뒤 찍는다
await a.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await a.screenshot({ path: `${out}/6-sheet.png` });
await a.click('#do-block');
check('차단은 한 번 더 묻는다(확인 단계)', await a.locator('#sheet-block').isVisible());
await a.screenshot({ path: `${out}/6b-block-confirm.png` });
await a.click('#do-block-yes');
await a.waitForSelector('#cands-empty:not([hidden])');
check('차단 뒤 후보가 비고 빈 상태', true);
await a.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await a.screenshot({ path: `${out}/7-empty.png` });

// C: 삭제 → 빈 상태, 다시 조회하면 프로필 없음
await c.goto(`${base}/team/me/`);
await c.waitForSelector('#danger:not([hidden])');
await c.click('#del-ask');
await c.waitForTimeout(400);
check('삭제는 한 번 더 확인', await c.locator('#del-sheet').isVisible());
await c.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await c.screenshot({ path: `${out}/8-delete.png` });
await c.click('#del-yes');
await c.waitForURL('**/team/');
await c.waitForSelector('#no-profile:not([hidden])');
await c.waitForFunction(() => [...document.images].every((i) => i.complete)).catch(() => {}); // 그림이 다 뜬 뒤 찍는다
await c.screenshot({ path: `${out}/9-no-profile.png` });
check('삭제 뒤 /team/ 은 프로필 만들기 빈 상태', true);

// 가로 넘침 없음
for (const [n, pg] of [['A', a], ['C', c]] as const) check(`${n} 가로 넘침 없음`, await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

await browser.close();
await new Promise((r) => web.close(r)); await new Promise((r) => api.close(r));
console.log(results.join('\n')); console.log(`== 통과 ${results.length - bad} · 실패 ${bad}`);
process.exit(bad ? 1 : 0);
