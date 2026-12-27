// 태어난 해로만 나이를 적은 열린 공고(12/27)가 자격 체커에서 나이 밖이면 안 보이고 안이면 뜨는지 두 엔진에서 본다. BASE=주소
import fs from 'node:fs';
import { chromium, webkit } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://127.0.0.1:4472';
const SLUGS = ['2026-girl-group-project-8a7d3180', '2026-64de0ab6', '2026-ador-auditio-fd2b1b04', '2026-koz-c4c4eaa6', '2026-pledis-auditio-bd909bd6', '4-6c0bc0e1', '2027-starship-audition-in-korea-17a2817c', '1-ai-siadaff-b1b74165', '2027-re-sso-3f993794', '2027-d7762455', '2027-pledis-0396961b', '2027-it-it-deb67d5a', 'world-junior-art-competition-90b09471', 'world-children-art-design-contest-195e4eb9', '2027-wakeone-the-land-no-limit-34614aa4', 'bandai-namco-x-mnet-8ba38879', '2027-12-31-189a790d', 'g-85919a10'];
const AGES = [10, 13, 16, 20, 24, 30, 45];
const out = ['엔진\t나이\t' + SLUGS.join('\t')];
for (const [ename, eng] of [['chromium', chromium], ['webkit', webkit]]) {
  const b = await eng.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  for (const age of AGES) {
    await p.goto(`${BASE}/check/`);
    await p.fill('#age', String(age)); await p.check('input[name=student][value=no]', { force: true }); await p.click('#next');
    await p.selectOption('#region', '서울'); await p.check('input[name=biz][value=없음]', { force: true }); await p.click('#next');
    await p.waitForSelector('#result:not([hidden])'); await p.waitForTimeout(400);
    const where = await p.evaluate(async (slugs) => {
      const has = () => slugs.filter((s) => !!document.querySelector(`#out a[href*="/g/${s}/"]`));
      const ok = has();
      document.querySelector('input[name=view][value="확인 필요"]').click(); await new Promise((r) => setTimeout(r, 300));
      const unk = has();
      return slugs.map((s) => (ok.includes(s) ? '맞음' : unk.includes(s) ? '확인' : '-'));
    }, SLUGS);
    out.push([ename, age, ...where].join('\t'));
  }
  await b.close();
}
console.log(out.join('\n'));
