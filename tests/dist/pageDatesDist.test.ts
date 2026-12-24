import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// SPEC §76 — 사이트맵, 고친 날 표, 쪽 안의 고친 날이 서로 맞다
const dates = JSON.parse(readFileSync('dist/page-dates.json', 'utf8')) as Record<string, [string, string]>;
const rows = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/gonggo\.oaksoo\.com([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]);
describe('AC-76-3', () => {
  it('사이트맵의 모든 쪽에 표와 같은 고친 날', () => {
    expect(rows.length).toBe(readFileSync('dist/sitemap.xml', 'utf8').match(/<loc>/g)!.length);
    for (const [p, at] of rows) { expect(at, p).toBe(dates[p][1]); expect(at, p).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/); }
  });
  it('쪽 안의 dateModified가 같은 날', () => {
    for (const [p, [, at]] of Object.entries(dates)) {
      const m = readFileSync(`dist${p}index.html`, 'utf8').match(/"dateModified":"([^"]+)"/);
      if (m) expect(m[1], p).toBe(at.slice(0, 10));
    }
  });
});
