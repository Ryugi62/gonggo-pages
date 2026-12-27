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
  await b.close();
}
console.log(out.join('\n'));
