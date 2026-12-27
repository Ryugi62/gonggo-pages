import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { siteData } from './_data.ts';
import { policyNotice } from '../../src/domain/youthPolicy.ts';

const noticed = siteData().listings.filter((l) => policyNotice(l));
const main = (f: string) => readFileSync(f, 'utf8').match(/<main[\s\S]*<\/main>/)![0].replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
const count = (s: string, w: string) => s.replace(/<[^>]*>/g, '').split(w).length - 1;
it('§99 안내는 상세와 읽는 법에 한 번씩, 원문은 정보 줄에 하나', () => {
  expect(noticed.length).toBeGreaterThan(30);
  for (const l of noticed) {
    const n = policyNotice(l)!, h = main(`dist/g/${l.slug}/index.html`);
    expect(count(h, n), l.slug).toBe(1);
    const rows = h.match(/<ul class="info-rows"[\s\S]*?<\/ul>/)![0];
    expect(rows, l.slug).not.toContain('>마감<');
    expect(rows, l.slug).toContain('사업 원문 보기');
    expect(h.split('사업 원문 보기').length - 1, l.slug).toBe(1);
    expect(h, l.slug).not.toMatch(/끝난 원문|주관 기관의 최신/);
    const r = `dist/g/${l.slug}/read/index.html`;
    if (!existsSync(r)) continue;
    expect(count(main(r), n), r).toBe(1);
    expect(main(r), r).not.toContain('이미 끝난 공고라서');
  }
});
