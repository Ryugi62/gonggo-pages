import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// §91 — 만들어진 상세 전체에서 우리가 쓴 자리만 본다(공고 이름과 원문의 「대회」는 그대로)
const DIST = join(process.cwd(), 'dist');
const listings = (JSON.parse(readFileSync(join(DIST, 'app-data/catalog.json'), 'utf8')) as { slug: string; category: string }[]);
const OURS = /이 대회(?:로|는| )|비슷한 대회|지금 낼 수 있는 대회 보기|<span>대회가 원하는 것|aria-label="대회 정보"/;
describe('§91 종류에 맞는 말', () => {
  it('지원사업, 대외활동, 장학 상세에는 0, 공모전과 해커톤은 정보 줄이 대회 그대로', () => {
    const bad: string[] = []; const n = { contest: 0, other: 0 };
    for (const l of listings) for (const p of [`g/${l.slug}/index.html`, `g/${l.slug}/read/index.html`]) {
      const f = join(DIST, p); if (!existsSync(f)) continue;
      const h = readFileSync(f, 'utf8');
      const ours = [...h.matchAll(/<a class="cta"[\s\S]*?<\/a>|<h2 id="rel-h">[^<]*|<ul class="info-rows"[^>]*>|<b>심사에서 보는 4가지 먼저 보기<\/b><span>[^<]*<\/span>/g)].map((m) => m[0]).join('\n');
      if (l.category === '공모전' || l.category === '해커톤') { n.contest++; if (/이 공고(?:로| )|비슷한 공고|공고 정보|낼 수 있는 공고 보기/.test(ours)) bad.push(p); }
      else { n.other++; if (OURS.test(ours)) bad.push(p); }
    }
    expect(bad.slice(0, 5)).toEqual([]); expect(n.contest).toBeGreaterThan(100); expect(n.other).toBeGreaterThan(100);
  });
});
