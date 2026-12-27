import { chromium, webkit } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://127.0.0.1:4472';
for (const [n, e] of [['chromium', chromium], ['webkit', webkit]]) {
  const b = await e.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  for (const [slug, ages] of [['2026-koz-c4c4eaa6', ['30', '15', '']], ['2027-re-sso-3f993794', ['30', '22']], ['bandai-namco-x-mnet-8ba38879', ['12', '30']], ['2027-it-it-deb67d5a', ['10', '20', '25', '30', '31']]]) for (const age of ages) {
    await p.goto(`${BASE}/`); await p.evaluate((a) => localStorage.setItem('gk_start', JSON.stringify({ status: '기창업', age: a, field: '상경', goals: ['창업 자금'], hours: 8, region: '서울', mode: '대면 가능' })), age);
    await p.goto(`${BASE}/g/${slug}/`); await p.waitForTimeout(300);
    console.log(n, slug, age || '(비움)', await p.$eval('#fit-line', (x) => x.textContent.trim().replace(/\s+/g, ' ')).catch(() => '(줄 없음)'));
  }
  await b.close();
}
