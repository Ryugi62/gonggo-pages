// 여러 시도 묶음 공고 판정을 브라우저에서 본다. BASE=주소
import { chromium, webkit } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://127.0.0.1:4471';
const out = [];
for (const [ename, eng] of [['chromium', chromium], ['webkit', webkit]]) {
  const b = await eng.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  // 1) 상세의 내 조건 판정(시작 답 gk_start)
  for (const slug of ['2026-79e06bb1', '2026-ai-441c72af', '2026-19cb801d']) for (const region of ['서울', '대구', '경북', '부산', '']) {
    await p.goto(`${BASE}/`); await p.evaluate((r) => localStorage.setItem('gk_start', JSON.stringify({ status: '기창업', age: '30', field: '상경', goals: ['창업 자금'], hours: 8, region: r, mode: '대면 가능' })), region);
    await p.goto(`${BASE}/g/${slug}/`); await p.waitForTimeout(300);
    const line = await p.$eval('#fit-line', (e) => `${e.className}|${e.textContent.trim()}`).catch(() => '(줄 없음)');
    out.push([ename, '상세', slug, region || '(비움)', line].join('\t'));
  }
  // 2) 자격 체커(/check/) — 사회적기업(대구·경북) 줄이 어느 칸에 드나
  for (const region of ['서울', '대구', '경북']) {
    await p.goto(`${BASE}/check/`);
    await p.fill('#age', '30'); await p.check('input[name=student][value=no]', { force: true }); await p.click('#next');
    await p.selectOption('#region', region); await p.check('input[name=biz][value=사업자]', { force: true }); await p.click('#next');
    await p.waitForSelector('#result:not([hidden])'); await p.waitForTimeout(400);
    const where = await p.evaluate(async () => {
      const has = () => !!document.querySelector('#out a[href*="2026-79e06bb1"]');
      const ok = has();
      (document.querySelector('input[name=view][value="확인 필요"]')).click(); await new Promise((r) => setTimeout(r, 200));
      const unk = has();
      return ok ? '맞음 칸' : unk ? '확인 필요 칸' : '안 보임(안 맞음)';
    });
    out.push([ename, '체커', '2026-79e06bb1', region, where].join('\t'));
  }
  // 3) 검수 막힘 1 여섯 쪽(12/27): 나이 25·사업자, 묶음 밖 제주 / 묶음 안 / 비움
  const SIX = [['2026-47977238', '경북'], ['g-1b2ddde0', '경기'], ['2026-11adce25', '전남'], ['2026-ai-1397c860', '충남'], ['g-8f143a8b', '경남'], ['2027-re-sso-3f993794', '서울']];
  for (const [slug, inside] of SIX) for (const region of ['제주', inside, '']) {
    await p.goto(`${BASE}/`); await p.evaluate((r) => localStorage.setItem('gk_start', JSON.stringify({ status: '기창업', age: '25', field: '상경', goals: ['창업 자금'], hours: 8, region: r, mode: '대면 가능' })), region);
    await p.goto(`${BASE}/g/${slug}/`); await p.waitForTimeout(300);
    const line = await p.$eval('#fit-line', (e) => `${e.className}|${e.textContent.trim()}`).catch(() => '(줄 없음)');
    out.push([ename, '상세', slug, region || '(비움)', line].join('\t'));
  }
  for (const region of ['제주', '경북', '경기', '전남', '충남', '경남', '서울']) {
    await p.goto(`${BASE}/check/`);
    await p.fill('#age', '25'); await p.check('input[name=student][value=no]', { force: true }); await p.click('#next');
    await p.selectOption('#region', region); await p.check('input[name=biz][value=사업자]', { force: true }); await p.click('#next');
    await p.waitForSelector('#result:not([hidden])'); await p.waitForTimeout(400);
    const where = await p.evaluate(async (slugs) => {
      const has = () => slugs.filter((s) => !!document.querySelector(`#out a[href*="/g/${s}/"]`));
      const ok = has();
      (document.querySelector('input[name=view][value="확인 필요"]')).click(); await new Promise((r) => setTimeout(r, 200));
      const unk = has();
      return slugs.map((s) => `${s}:${ok.includes(s) ? '맞음 칸' : unk.includes(s) ? '확인 필요 칸' : '안 보임'}`).join(' ');
    }, SIX.map(([s]) => s));
    out.push([ename, '체커', '여섯 쪽', region, where].join('\t'));
  }
  await b.close();
}
console.log(out.join('\n'));
