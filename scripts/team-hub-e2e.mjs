// SPEC §125 — 팀원 찾기를 끝까지 눌러 본다. 진짜 API 코드 + dist, 이 컴퓨터 안에서만. node scripts/team-hub-e2e.mjs [그림 폴더]
import { chromium, webkit } from 'playwright-core';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { call, profile, serve, seed, tokenOf } from './team-hub-serve.mjs';

const out = process.argv[2] ?? '/tmp/team-hub'; mkdirSync(out, { recursive: true });
const pw = `${homedir()}/Library/Caches/ms-playwright`, last = (re) => `${pw}/${readdirSync(pw).filter((x) => re.test(x)).sort().at(-1)}`;
const chrome = process.env.CHROME_PATH ?? `${last(/^chromium-\d+$/)}/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const mixed = process.env.TEAM_MIXED === '1';
const log = []; let bad = 0;
const check = (n, ok, x = '') => { if (!ok) bad++; log.push(`${ok ? 'ok  ' : 'FAIL'} ${n}${x === '' ? '' : ` — ${x}`}`); };
const eq = (n, a, b) => check(n, a === b, a === b ? '' : `${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const engines = { chrome: await chromium.launch({ executablePath: chrome }), safari: await webkit.launch(process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : { executablePath: `${last(/^webkit-\d+$/)}/pw_run.sh` }) };
async function open(b, w, tag, opt = {}) {
  const c = await b.newContext({ viewport: { width: w, height: w < 761 ? 844 : 800 }, colorScheme: 'dark', hasTouch: w < 761, ...opt }), p = await c.newPage();
  p.on('pageerror', (e) => check(`${tag} 화면 오류 없음`, false, e.message)); p.setDefaultTimeout(8000);
  return p;
}
const vis = (p, sel) => p.locator(`${sel}:visible`).first();
const h1 = (p) => p.locator('#tv h1').innerText();
const waitH1 = (p, t) => p.locator('#tv h1', { hasText: t }).waitFor({ state: 'attached' });
const toast = (p, t) => p.locator('#toast', { hasText: t }).waitFor();
const focus = (p) => p.evaluate(() => { const a = document.activeElement; return `${a.tagName} ${a.id || a.textContent.slice(0, 24)}`; });
const flat = (p, n) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth).then((x) => check(`${n} 옆 넘침 0`, x <= 0, x));
const reqs = (p) => p.goto(new URL('/team/#reqs', p.url()).href).then(() => p.reload());

/** 두 사람이 모집하고 지원하고 수락하고 마친다 */
async function flow(name, b, w) {
  const s = await serve(0), t = `${name} ${w}`, a = await open(b, w, `${t} A`), c = await open(b, w, `${t} C`);
  try {
    await a.goto(`${s.base}/team/?board=1`); await a.locator('.tv-sub', { hasText: '아직 모집 중인 팀이 없어요' }).waitFor();
    eq(`${t} 0개 주소에서 board만 지움`, new URL(a.url()).pathname + new URL(a.url()).search, '/team/'); eq(`${t} 0개 제목`, await h1(a), '같이 나갈 팀을 찾아요');
    eq(`${t} 큰 파란 단추 하나`, await a.locator('.tv-go:visible').count(), 1); await flat(a, `${t} 0개`);
    const first = await vis(a, '.tv-cd').locator('b').innerText();
    await a.evaluate(() => scrollTo(0, 300)); await a.waitForTimeout(200);
    await vis(a, '.tv-cd').click({ position: { x: 30, y: 100 } }); await waitH1(a, '팀원 모집하기');
    eq(`${t} 누른 대회가 골라진 쓰기`, await a.locator('.tv-pkd b').innerText(), first); eq(`${t} 초점은 새 제목`, await focus(a), 'H1 팀원 모집하기'); eq(`${t} 맨 위에서 시작`, await a.evaluate(() => scrollY), 0);
    await a.goBack(); await waitH1(a, '같이 나갈'); await a.waitForTimeout(100); check(`${t} 뒤로 가면 보던 자리`, Math.abs(await a.evaluate(() => scrollY) - 300) < 40, await a.evaluate(() => scrollY));
    await a.goForward(); await waitH1(a, '팀원 모집하기');
    await vis(a, '[data-submit]').click(); eq(`${t} 빈칸 안내`, await a.locator('.tv-er:visible').count(), 6);
    check(`${t} 첫 빈칸으로 초점`, (await focus(a)).startsWith('BUTTON 기획'), await focus(a));
    await a.locator('[data-pick=role][data-val=개발]').click(); eq(`${t} 고르면 그 안내가 사라짐`, await a.locator('.tv-er:visible').count(), 5);
    await a.locator('[data-slot="1"]').click(); eq(`${t} 인원 늘리기`, await a.locator('.tv-stp b').innerText(), '2명');
    if(mixed) {
      for(const role of ['디자인','기획']) await a.locator(`[data-pick=role][data-val=${role}]`).click();
      eq(t+' 모두 네 명',await a.locator('.tv-sum').innerText(),'모두 4명');
    }
    await a.locator('[data-ung]').click(); await a.locator('[data-n=q]').fill('없는공고이름'); await a.locator('.tv-none').waitFor();
    await a.locator('[data-n=q]').fill(process.env.TEAM_QUERY || '공모전'); await a.locator('#tv-found [data-setg]').first().click(); await a.locator('.tv-pkd').waitFor();
    check(`${t} 마감일은 1월 10일 꼴`, /^\d+월 \d+일$/.test(await a.locator('.tv-date span').innerText()), await a.locator('.tv-date span').innerText());
    await a.locator('[data-n=nick]').fill('시험기획자'); await a.locator('select[data-n=field]').selectOption('기획'); await a.locator('[data-n=chat]').fill('https://open.kakao.com/o/testA1');
    if (w > 760) check(`${t} 미리 보기`, (await a.locator('#tv-prev').innerText()).includes('개발 2명')); else eq(`${t} 폰은 미리 보기 없음`, await a.locator('#tv-prev').isVisible(), false);
    await a.reload(); await waitH1(a, '팀원 모집하기'); eq(`${t} 새로고침해도 쓰던 것`, await a.locator('[data-n=nick]').inputValue(), '시험기획자'); eq(`${t} 오픈채팅은 안 남김`, await a.locator('[data-n=chat]').inputValue(), '');
    await a.locator('[data-n=chat]').fill('https://open.kakao.com/o/testA1'); await a.locator('[data-n=consent]').check(); await a.locator('[data-n=publish]').check(); await flat(a, `${t} 쓰기`);
    await a.evaluate(() => document.fonts.ready.then(() => scrollTo(0,0))); await a.waitForFunction(() => scrollY === 0);
    await a.screenshot({path:`${out}/write-${name}-${w}.png`,fullPage:true});
    await vis(a, '[data-submit]').click(); await waitH1(a, '모집 글을 올렸어요');
    check(`${t} 올린 내용`, (await a.locator('.tv-box').innerText()).includes('개발')); check(`${t} 올린 뒤 주소는 그 대회`, a.url().includes('/team/?g='));
    const share = a.url(); await flat(a, `${t} 올린 뒤`);
    await a.locator('.tv-two a').click(); await a.locator('h2', { hasText: '내가 올린 모집' }).waitFor();

    await c.goto(share); await c.locator('h2', { hasText: '모집 중인 팀 1' }).waitFor(); check(`${t} 만든 사람 이름은 안 보임`, !(await c.content()).includes('시험기획자'));
    await c.locator('.tv-t1').click(); await waitH1(c, mixed?'팀원 4명을 찾고 있어요':'개발 2명을 찾고 있어요'); await flat(c, `${t} 모집 글`);
    await vis(c, '[data-join]').click(); await c.locator('#tv-dialog[open]').waitFor(); eq(`${t} 창 안으로 초점`, await focus(c), 'H2 tv-sh');
    await c.keyboard.press('Escape'); await c.locator('#tv-dialog').waitFor({ state: 'hidden' }); check(`${t} Esc 뒤 누른 단추로`, (await focus(c)).startsWith(mixed?'BUTTON 지원하기':'BUTTON 개발 역할로 지원'), await focus(c));
    await vis(c, '[data-join]').click(); await c.locator('#tv-dialog[open]').waitFor(); await c.goBack(); await c.locator('#tv-dialog').waitFor({ state: 'hidden' }); eq(`${t} 뒤로 가기는 창만 닫음`, await h1(c), mixed?'팀원 4명을 찾고 있어요':'개발 2명을 찾고 있어요');
    await vis(c, '[data-join]').click(); await c.locator('#tv-dialog[open]').waitFor(); await c.mouse.click(4, 4); await c.locator('#tv-dialog').waitFor({ state: 'hidden' }); check(`${t} 바깥 누르면 닫힘`, true);
    const postURL=c.url();
    await c.screenshot({path:`${out}/post-${name}-${w}.png`,fullPage:true});
    await vis(c, '[data-join]').click();
    if(mixed) {
      await c.locator('[data-pick=joinRole][data-val=디자인]').click();
      await c.screenshot({path:`${out}/join-${name}-${w}.png`});
    }
    await c.locator('#tv-dialog [data-send]').click(); eq(`${t} 지원 창 빈칸 안내`, await c.locator('#tv-dialog .tv-er').count(), 4);
    await c.locator('#tv-dialog [data-n=nick]').fill('시험개발자'); await c.locator('#tv-dialog select').selectOption('개발'); await c.locator('#tv-dialog [data-n=chat]').fill('https://open.kakao.com/o/testC1'); await c.locator('#tv-dialog [data-n=consent]').check();
    await c.locator('#tv-dialog [data-send]').dblclick(); await toast(c, '지원을 보냈어요'); check(`${t} 지원한 뒤 못 누름`, await c.locator('[data-join]').count() === 0); check(`${t} 수락 전 상대 주소 없음`, !(await c.content()).includes('testA1'));

    await reqs(a); await a.locator('h2', { hasText: '내가 답할 요청' }).waitFor(); eq(`${t} 답할 것 수`, await a.locator('.tv-n').innerText(), '1'); check(`${t} 수락 전 지원자 주소 없음`, !(await a.content()).includes('testC1')); await flat(a, `${t} 내 팀`);
    await a.screenshot({ path: `${out}/mine-${name}-${w}.png`, fullPage: true });
    await a.locator('[data-acc]').click(); await toast(a, '수락했어요'); await a.locator('h2', { hasText: '함께하는 사람' }).waitFor(); eq(`${t} 답한 뒤 수 없음`, await a.locator('.tv-n').count(), 0);
    if(mixed){
      check(t+' 수락한 역할 표시',(await a.locator('.tv-team').innerText()).includes('디자인 역할'));
      await c.goto(postURL); await waitH1(c,'팀원 3명을 찾고 있어요');
      eq(t+' 남은 자리',await c.locator('.tv-rl li').evaluateAll(xs=>xs.map(x=>x.textContent).join('/')),'개발2명 남음/디자인다 찼어요/기획1명 남음');
      await c.screenshot({path:`${out}/left-${name}-${w}.png`,fullPage:true});
      const board = (await call(s.base,99,'GET','/board')).posts[0];
      eq(t+' 2,0,1',board.needs.map(n=>n.remaining).join(','),'2,0,1');
    }
    const nm = a.locator('.tv-team .nm').first();
    const rendered = await nm.innerText();
    eq(t + ' 수락 뒤 이름 공백', rendered, await nm.textContent());
    if (process.env.TEAM_EXPECT) eq(t + ' 대회 이름', rendered, process.env.TEAM_EXPECT);
    check(t + ' 제목 한 문단, 넘침 없음', await nm.evaluate(el => !/flex|grid/.test(getComputedStyle(el).display) && el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().height >= 44));
    await nm.screenshot({ path: out + '/name-' + name + '-' + w + '.png' });
    const chat = a.locator('.tv-ms a[href^="https://open.kakao.com"]').first(); check(`${t} 수락 뒤 오픈채팅, 새 창과 noopener`, (await chat.getAttribute('rel') ?? '').includes('noopener'), await chat.getAttribute('href'));
    await a.locator('[data-card]').first().click(); await a.locator('.tv-pre').waitFor(); check(`${t} 정한 것 정리에 연락처 없음`, !(await a.locator('.tv-pre').innerText()).includes('open.kakao')); await a.locator('#tv-dialog [data-x]').click(); await a.locator('#tv-dialog').waitFor({ state: 'hidden' });
    await reqs(c); await c.locator('h2', { hasText: '함께하는 사람' }).waitFor(); check(`${t} 지원자도 주소가 열림`, (await c.content()).includes('testA1'));

    await a.locator('.tv-tabs a', { hasText: '사람 찾기' }).click(); await waitH1(a, '어떤 사람을'); await a.locator('[data-pick=people][data-val=개발]').click(); await a.locator('.tv-per').waitFor(); eq(`${t} 사람 찾기`, await a.locator('.tv-per b').first().innerText(), '시험개발자'); await flat(a, `${t} 사람`);
    await a.locator('[data-pick=people][data-val=글쓰기]').click(); await a.locator('.tv-emp').waitFor(); check(`${t} 없는 분야`, (await a.locator('.tv-emp').innerText()).includes('글쓰기 분야로 올린 사람이 없어요'));
    if(mixed) {
      await seed(s.base,10);
      const target = new URL(postURL).searchParams.get('p');
      await c.goto(s.base+'/team/'); await c.reload();
      for(const role of ['디자인','기획','개발']) {
        const pick=c.locator(`[data-pick='f.role'][data-val=${role}]`);
        await pick.click();
        const card=c.locator(`.tv-t1[href*='${target}']`);
        eq(t+' 거르기 '+role,await card.count(),role==='디자인'?0:1);
        if (role!=='디자인') check(t+' 고른 역할 우선 '+role,(await card.innerText()).startsWith(role));
      }
    }
    await reqs(a); await a.locator('[data-close]').click(); await a.locator('#tv-dialog [data-doclose]').click(); await toast(a, '모집을 마쳤어요'); await a.locator('.tv-small', { hasText: '모집을 마쳤어요' }).waitFor();
    await a.locator('[data-dots]').first().click(); await a.locator('[data-toblock]').click(); check(`${t} 차단은 한 번 더 물음`, (await a.locator('#tv-sh').innerText()).includes('차단할까요')); await a.locator('[data-doblock]').click(); await toast(a, '차단했어요'); await a.locator('h2', { hasText: '함께하는 사람' }).waitFor({ state: 'detached' }); check(`${t} 차단하면 사라짐`, true);
    // 프로필: 고치고 지우기
    await a.locator('.tv-mine .tv-side a').click(); await a.locator('#form:not([hidden])').waitFor(); eq(`${t} 프로필 불러옴`, await a.locator('#nick').inputValue(), '시험기획자'); await flat(a, `${t} 프로필`);
    await a.screenshot({ path: `${out}/me-${name}-${w}.png`, fullPage: true });
    await a.locator('#nick').fill('시험기획자둘'); await a.locator('#save').click(); await toast(a, '프로필을 저장했어요'); check(`${t} 저장하면 내 팀으로`, a.url().endsWith('/team/#reqs'), a.url()); check(`${t} 바뀐 이름`, (await a.locator('.tv-mine .tv-side').innerText()).includes('시험기획자둘'));
    await a.locator('.tv-mine .tv-side a').click(); await a.locator('#del-ask').click(); await a.locator('#del-yes').click(); await a.waitForURL('**/team/'); await reqs(a); await a.locator('h2', { hasText: '프로필이 아직 없어요' }).waitFor(); check(`${t} 지우면 바로 없음`, true);
  } catch (e) { check(`${t} 끝까지`, false, String(e).split('\n').slice(0, 3).join(' ')); await a.screenshot({ path: `${out}/fail-A-${name}-${w}.png` }).catch(() => {}); await c.screenshot({ path: `${out}/fail-C-${name}-${w}.png` }).catch(() => {}); }
  await a.context().close(); await c.context().close(); s.close();
}
/** 많을 때, 주소로 바로 열기, 받는 중과 못 받음, 신고, 다른 사람이 먼저 바꾼 것 */
async function states(name, b, w) {
  const s = await serve(30), t = `${name} ${w} 많음`, p = await open(b, w, t);
  try {
    await p.goto(`${s.base}/team/`); await p.locator('h2', { hasText: '지금 모집 중인 팀 30' }).waitFor(); eq(`${t} 여덟까지`, await p.locator('.tv-t1').count(), 8); await flat(p, t);
    check(`${t} 3일 안은 주황`, await p.locator('.tv-t1 .soon').count() === 1);
    await p.locator('[data-moret]').click(); eq(`${t} 열둘 더`, await p.locator('.tv-t1').count(), 20);
    await p.locator('.tv-t1').nth(15).click(); await p.locator('.tv-facts').waitFor(); await p.goBack(); await waitH1(p, '같이 나갈'); eq(`${t} 돌아와도 더 본 만큼`, await p.locator('.tv-t1').count(), 20);
    await p.locator('[data-pick="f.role"][data-val=디자인]').click(); check(`${t} 역할로 좁힘`, (await p.locator('.tv-t1 .r b').allInnerTexts()).every((x) => x.startsWith('디자인')));
    await p.locator('[data-more]').click(); await p.locator('[data-n="f.region"]').selectOption('제주'); check(`${t} 조건 창 단추에 수`, (await p.locator('#tv-dialog .tv-go').innerText()) === '0팀 보기', await p.locator('#tv-dialog .tv-go').innerText());
    await p.locator('#tv-dialog .tv-go').click(); await p.locator('.tv-emp', { hasText: '이 조건에 맞는 팀은' }).waitFor(); eq(`${t} 조건 수`, await p.locator('[data-more]').innerText(), '조건 1'); await p.locator('.tv-emp [data-clear]').click(); eq(`${t} 조건 지우기`, await p.locator('.tv-t1').count(), 8);
    const n = await p.locator('.tv-ls a:visible').count(); await p.locator('[data-morec]').click(); check(`${t} 대회 더 보기`, await p.locator('.tv-ls a:visible').count() === n + 12);
    await p.locator('[data-topic="4"]').click(); check(`${t} 주제 고르면 같은 색`, new Set(await p.locator('.tv-cd').evaluateAll((x) => x.map((e) => e.style.getPropertyValue('--c')))).size === 1);
    await p.goto(`${s.base}/team/?p=${s.ids[2]}`); await p.locator('[data-star]').click(); await toast(p, '관심 팀에 담았어요'); await p.locator('.tv-back').click(); await waitH1(p, '같이 나갈'); eq(`${t} 주소로 온 뒤 뒤로는 첫 화면`, new URL(p.url()).pathname + new URL(p.url()).search, '/team/');
    await p.locator('.tv-tabs a', { hasText: '내 팀' }).click(); await p.locator('h2', { hasText: '관심 팀' }).waitFor(); check(`${t} 관심 팀`, true);
    for (const [u, x] of [['/team/?g=no-such', '공고를 찾지 못했어요'], ['/team/?board=1&g=no-such', '공고를 찾지 못했어요'], ['/team/?p=b000000000000', '모집이 끝났어요'], ['/team/#need', '어떤 사람을 찾나요'], ['/team/?board=1#reqs', '내 팀']]) { await p.goto('about:blank'); await p.goto(s.base + u); await waitH1(p, x).then(() => check(`${t} ${u}`, true)); }
    await call(s.base, 3, 'POST', `/board/${s.ids[2]}/close`, {}); await p.goto(`${s.base}/team/?p=${s.ids[2]}`); await p.reload(); await waitH1(p, '모집이 끝났어요'); check(`${t} 마친 글 주소`, true);
    // 신고 — 내 모집에 지원한 사람
    const q = await open(b, w, t); await q.goto(`${s.base}/team/`); await q.evaluate((k) => localStorage.setItem('gk_team_token', k), tokenOf(1));
    await call(s.base, 40, 'POST', '/profile', profile('시험신고', '기획')); await call(s.base, 40, 'POST', `/board/${s.ids[0]}/join`, {});
    await q.goto(`${s.base}/team/#reqs`); await q.reload(); await q.locator('.tv-per', { hasText: '시험신고' }).locator('[data-dots]').click(); await q.locator('[data-toreport]').click(); await q.locator('[data-doreport]').first().click(); await toast(q, '신고를 받았어요'); await q.locator('.tv-per', { hasText: '시험신고' }).waitFor({ state: 'detached' }); check(`${t} 신고하면 숨김`, true); await q.context().close();
    // 못 받음 → 다시, 받는 중
    let fail = true; await p.route('**/api/team/board', async (r) => { if (fail) return r.abort(); await new Promise((d) => setTimeout(d, 700)); return r.continue(); });
    await p.goto(`${s.base}/team/`); await p.reload(); await waitH1(p, '모집 글을 불러오지 못했어요'); fail = false; await p.locator('[data-retry]').click(); await waitH1(p, '같이 나갈'); check(`${t} 다시 받는 중에도 대회 칸`, await p.locator('.tv-cd:visible').count() > 1); await p.locator('.tv-t1').first().waitFor(); check(`${t} 못 받음에서 다시`, true);
    await p.reload(); await p.waitForTimeout(150); check(`${t} 받는 중에도 대회 칸`, await p.locator('.tv-cd:visible').count() > 1 && await p.locator('#tv-wait .tv-sk').count() === 8); await p.screenshot({ path: `${out}/load-${name}-${w}.png` });
    await p.goto(`${s.base}/team/?p=${s.ids[3]}`); await p.waitForTimeout(100); check(`${t} 다른 화면은 회색 칸부터`, await p.locator('#tv').isHidden() && await p.locator('#tv-pre').isVisible()); await p.locator('.tv-facts').waitFor();
  } catch (e) { check(`${t} 끝까지`, false, String(e).split('\n').slice(0, 3).join(' ')); await p.screenshot({ path: `${out}/fail-many-${name}-${w}.png` }).catch(() => {}); }
  await p.context().close(); s.close();
}
/** 사람처럼 한 자리를 한 번만 누른다. 안내가 사라지며 화면이 밀리면 빗나간다(AC-125-10) */
async function tap(p, sel, left = false) {
  const l = p.locator(`${sel}:visible`).first(); await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(), x = r.x + (left ? 12 : r.width / 2), y = r.y + r.height / 2;
  if (p.viewportSize().width < 761) await p.touchscreen.tap(x, y); else { await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); }
  await p.waitForTimeout(250);
}
/** 안내를 고친 바로 다음 누름, 만나는 곳, 이미 모집 중인 대회, 창을 연 사이 끝난 모집 (AC-125-10~13) */
async function taps(name, b, w) {
  const s = await serve(4), t = `${name} ${w} 첫 누름`, D = '#tv-dialog ', url = 'https://open.kakao.com/o/zz1';
  const p = await open(b, w, t), m = await open(b, w, t), q = await open(b, w, t);
  try {
    await p.goto(`${s.base}/team/#new`); await p.locator('[data-setg]').first().click(); await p.locator('select[data-n=region]').selectOption(''); await vis(p, '[data-submit]').click();
    eq(`${t} 만나는 곳 안내`, await p.locator('[data-er=region]').innerText(), '만나는 곳을 골라 주세요'); eq(`${t} 안내 수`, await p.locator('.tv-er:visible').count(), 7);
    await p.locator('select[data-n=region]').selectOption('온라인'); eq(`${t} 고르면 사라짐`, await p.locator('[data-er=region]').count(), 0);
    await p.locator('[data-n=until]').fill(''); await vis(p, '[data-submit]').click(); eq(`${t} 마감일 안내`, await p.locator('[data-er=until]').count(), 1);
    await p.locator('[data-n=until]').fill(new Date(Date.now() + 9 * 3600e3 + 864e5).toISOString().slice(0, 10)); eq(`${t} 마감일을 고르면 사라짐`, await p.locator('[data-er=until]').count(), 0);
    await p.locator('[data-pick=role]').first().click(); await p.locator('select[data-n=field]').selectOption('기획');
    await p.locator('[data-n=chat]').click(); await p.keyboard.type('https://open'); eq(`${t} 틀린 동안은 안내가 남음`, await p.locator('[data-er=chat]').count(), 1); await p.keyboard.type(url.slice(12)); eq(`${t} 맞으면 바로 사라짐`, await p.locator('[data-er=chat]').count(), 0);
    await tap(p, 'label.tv-ck:has([data-n=consent])', true); check(`${t} 쓰기 동의 칸`, await p.locator('[data-n=consent]').isChecked());
    await p.locator('[data-n=nick]').click(); await p.keyboard.type('시험사람'); await tap(p, 'label.tv-pub', true); check(`${t} 쓰기 공개 칸`, await p.locator('[data-n=publish]').isChecked());
    await tap(p, '[data-submit]'); await waitH1(p, '모집 글을 올렸어요'); check(`${t} 쓰기 올리기`, true);

    await q.goto(`${s.base}/team/?p=${s.ids[1]}`); await vis(q, '[data-join]').click(); await q.locator(`${D}[data-send]`).click(); await q.locator(`${D}[data-n=nick]`).fill('시험지원'); await q.locator(`${D}select`).selectOption('디자인'); await q.locator(`${D}[data-n=chat]`).click(); await q.keyboard.type(url);
    await tap(q, `${D}label.tv-ck`, true); check(`${t} 지원 창 동의 칸`, await q.locator(`${D}[data-n=consent]`).isChecked());
    await q.locator(`${D}[data-n=chat]`).fill('x'); await q.locator(`${D}[data-send]`).click(); await q.locator(`${D}[data-n=chat]`).fill(''); await q.locator(`${D}[data-n=chat]`).click(); await q.keyboard.type(url);
    await tap(q, `${D}[data-send]`); await toast(q, '지원을 보냈어요'); check(`${t} 지원 보내기`, true);

    await m.goto(`${s.base}/team/`); await m.evaluate((k) => localStorage.setItem('gk_team_token', k), tokenOf(1));
    const slug = (await call(s.base, 1, 'GET', '/board')).posts.find((x) => x.id === s.ids[0]).slug;
    await m.goto(`${s.base}/team/?g=${slug}`); await m.reload(); await vis(m, '.tv-go').click(); await toast(m, '이미 모집하고 있어요'); check(`${t} 이미 모집 중이면 그 자리에서 알림`, !m.url().includes('#new'), m.url());
    await m.goto('about:blank'); await m.goto(`${s.base}/team/?g=${slug}#new`); await toast(m, '이미 모집하고 있어요'); eq(`${t} 주소로 열어도 골라 두지 않음`, await m.locator('.tv-pkd').count(), 0);

    await q.goto(`${s.base}/team/?p=${s.ids[2]}`); await vis(q, '[data-join]').click(); await call(s.base, 3, 'POST', `/board/${s.ids[2]}/close`, {}); await q.locator(`${D}[data-send]`).click(); await q.locator(`${D}.tv-er`).waitFor(); await q.waitForTimeout(300);
    await q.locator(`${D}[data-send]`).click(); await q.waitForTimeout(300); await q.locator(`${D}button[data-x]`).click(); await waitH1(q, '모집이 끝났어요'); eq(`${t} 끝난 모집은 지원하기가 없음`, await q.locator('[data-join]').count(), 0); check(`${t} 초점은 새 제목`, (await focus(q)).startsWith('H1'), await focus(q));
  } catch (e) { check(`${t} 끝까지`, false, String(e).split('\n').slice(0, 3).join(' ')); for (const [k, x] of [['p', p], ['q', q], ['m', m]]) await x.screenshot({ path: `${out}/fail-tap-${k}-${name}-${w}.png` }).catch(() => {}); }
  for (const x of [p, m, q]) await x.context().close(); s.close();
}
/** 맨 위로: 모집 중인 팀 화면에만, 폰 띠 위로 16, 누르면 맨 위 (AC-125-14) */
async function top(name, b, w) {
  const s = await serve(30), t = `${name} ${w} 맨 위로`, p = await open(b, w, t), B = '.to-top';
  try {
    await p.goto(`${s.base}/team/`); await p.locator('h2', { hasText: '지금 모집 중인 팀 30' }).waitFor(); await p.waitForTimeout(1100); eq(`${t} 처음엔 없음`, await p.locator(B).isVisible(), false);
    const up = async () => { await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(150); await p.evaluate(() => scrollTo(0, 1100)); await p.locator(B).waitFor(); };
    await up(); const g = await p.evaluate(() => { const r = document.querySelector('.to-top').getBoundingClientRect(), k = document.querySelector('.tv-bar').getBoundingClientRect(); return [Math.round(innerWidth - r.right - (innerWidth - document.documentElement.clientWidth)), Math.round((k.height ? k.top : innerHeight) - r.bottom), getComputedStyle(document.querySelector('main.wrap')).paddingBottom].join(); });
    eq(`${t} 오른쪽 16, 띠 위 16, 아래 여백`, g, w < 761 ? '16,16,32px' : '16,16,116px'); await p.screenshot({ path: `${out}/top-${name}-${w}.png` });
    await tap(p, B); await p.waitForFunction(() => scrollY === 0); eq(`${t} 누르면 맨 위, 단추는 사라짐`, await p.locator(B).isVisible(), false);
    await up(); await p.locator('.tv-ls a:visible').nth(6).click(); await p.locator('.tv-hd.tv-home').waitFor({ state: 'detached' }); eq(`${t} 다른 화면에는 없음`, await p.locator(B).isVisible(), false); eq(`${t} 다른 화면 여백 32`, await p.evaluate(() => getComputedStyle(document.querySelector('main.wrap')).paddingBottom), '32px');
  } catch (e) { check(`${t} 끝까지`, false, String(e).split('\n').slice(0, 3).join(' ')); }
  await p.context().close(); s.close();
}
/** 다섯 폭과 두 테마: 옆 넘침, 겹침, 누르는 것 44 */
async function looks(b, w, scheme) {
  for (const [k, s] of Object.entries(shared)) {
    const p = await open(b, w, `${w} ${scheme}`, { colorScheme: scheme });
    for (const [n, u] of [['home', '/team/'], ...(k === 'few' ? [['post', `/team/?p=${s.ids[1]}`], ['contest', `/team/?g=${s.g}`], ['new', '/team/#new'], ['people', '/team/#need'], ['mine', '/team/#reqs'], ['me', '/team/me/']] : [])]) {
      await p.goto('about:blank'); await p.goto(s.base + u); await p.locator(n === 'me' ? '#form:not([hidden])' : '#tv h1').first().waitFor({ state: 'attached' }); await p.waitForFunction(() => !document.getElementById('tv-wait') && !document.documentElement.dataset.tv); await flat(p, `${w} ${scheme} ${k} ${n}`);
      const small = await p.evaluate(() => [...document.querySelectorAll('#tv a,#tv button,#tv input,#tv select')].filter((e) => e.getClientRects().length && !e.closest('label')).filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 32; }).map((e) => e.outerHTML.slice(0, 70)));
      check(`${w} ${scheme} ${k} ${n} 누르는 것 44`, !small.length, small[0] ?? '');
      await p.screenshot({ path: `${out}/${k}-${n}-${w}-${scheme}.png`, fullPage: true });
    }
    await p.context().close();
  }
}
const shared = { zero: await serve(0), few: await serve(4), many: await serve(30) };
shared.few.g = (await call(shared.few.base, 1, 'GET', '/board')).posts.find((x) => x.id === shared.few.ids[0]).slug;
const jobs = [...Object.entries(engines).flatMap(([n, b]) => [390, 1280].map((w) => () => flow(n, b, w))), ...Object.entries(engines).flatMap(([n, b]) => [390, 1280].map((w) => () => taps(n, b, w))), ...Object.entries(engines).flatMap(([n, b]) => [320, 390, 1280].map((w) => () => top(n, b, w))), () => flow('chrome', engines.chrome, 320), ...Object.entries(engines).map(([n, b]) => () => states(n, b, n === 'chrome' ? 1280 : 390)), ...[320, 390, 900, 1280, 1600].map((w) => () => looks(engines.chrome, w, 'dark')), ...[390, 1280].map((w) => () => looks(engines.chrome, w, 'light'))];
if (process.env.TEAM_QUERY) jobs.splice(4);
if (mixed) jobs.push(() => flow('chrome', engines.chrome, 320));
await Promise.all([1, 2].map(async () => { for (let j; (j = jobs.shift());) await j(); }));
for (const s of Object.values(shared)) s.close();
for (const b of Object.values(engines)) await b.close();
writeFileSync(`${out}/결과.txt`, log.join('\n'));
console.log(log.filter((x) => x.startsWith('FAIL')).join('\n')); console.log(`${log.length - bad}/${log.length} 됨`); process.exit(bad ? 1 : 0);
