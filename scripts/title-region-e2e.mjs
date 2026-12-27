// 제목 꼬리표·관내로 정해진 지역 판정을 브라우저에서 본다(12/27 #18e6). BASE=주소, SLUGS=열린 쪽 목록 파일
import fs from 'node:fs';
import { chromium, webkit } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://127.0.0.1:4473';
const OPEN = process.env.SLUGS ? fs.readFileSync(process.env.SLUGS, 'utf8').split('\n').filter(Boolean) : ['2026-4-e267c006', '2026-3c65bc99'];
const out = [];
for (const [ename, eng] of [['chromium', chromium], ['webkit', webkit]]) {
  const b = await eng.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  // 1) 상세의 내 조건 판정(시작 답 gk_start)
  const CASES = [['2026-4-db9ecdd5', ['광주','전남','서울']], ['2026-4-e267c006', ['서울', '광주', '전남', '']], ['2026-3c65bc99', ['서울', '전남', '광주', '']], ['2026-f6cc21e7', ['서울', '광주', '전남', '']], ['g-b7f168d7', ['서울', '경남', '']]];
  for (const [slug, regions] of CASES) for (const region of regions) {
    await p.goto(`${BASE}/`); await p.evaluate((r) => localStorage.setItem('gk_start', JSON.stringify({ status: '기창업', age: '30', field: '상경', goals: ['창업 자금'], hours: 8, region: r, mode: '대면 가능' })), region);
    await p.goto(`${BASE}/g/${slug}/`); await p.waitForTimeout(300);
    const line = await p.$eval('#fit-line', (e) => `${e.className}|${e.textContent.trim()}`).catch(() => '(줄 없음)');
    out.push([ename, '상세', slug, region || '(비움)', line].join('\t'));
  }
  // 2) 자격 체커(/check/) 나이 30·학생 아님·사업자 — 바뀐 열린 쪽이 다른 지역에서 맞음 칸에 없는지
  for (const region of ['서울', '경북', '부산', '전남', '광주', '경남']) {
    await p.goto(`${BASE}/check/`);
    await p.fill('#age', '30'); await p.check('input[name=student][value=no]', { force: true }); await p.click('#next');
    await p.selectOption('#region', region); await p.check('input[name=biz][value=사업자]', { force: true }); await p.click('#next');
    await p.waitForSelector('#result:not([hidden])'); await p.waitForTimeout(500);
    const r = await p.evaluate(async (slugs) => {
      const has = () => slugs.filter((s) => !!document.querySelector(`#out a[href*="/g/${s}/"]`));
      const ok = has();
      document.querySelector('input[name=view][value="확인 필요"]').click(); await new Promise((r) => setTimeout(r, 300));
      return { ok, unk: has().filter((s) => !ok.includes(s)) };
    }, OPEN);
    out.push([ename, '체커', `바뀐 열린 ${OPEN.length}쪽`, region, `맞음 칸 ${r.ok.length}: ${r.ok.join(',')}`, `확인 필요 칸 ${r.unk.length}`].join('\t'));
  }
  await b.close();
}
console.log(out.join('\n'));
