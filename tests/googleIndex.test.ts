import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sitePaths, allListings, today, nowHM } from '../src/adapters/site/data.ts';
import { isOpen } from '../src/domain/freshness.ts';

// SPEC §53 — 구글 색인 집중: 마감 상세는 sitemap 밖 + googlebot noindex(네이버 유지)
describe('§53 구글 색인 집중', () => {
  const closed = allListings.filter((l) => l.deadline && !isOpen(l, today, nowHM));
  const open = allListings.filter((l) => !l.deadline || isOpen(l, today, nowHM));
  it('표본 전제: 마감·열린 상세가 둘 다 있다', () => {
    expect(closed.length).toBeGreaterThan(0);
    expect(open.length).toBeGreaterThan(0);
  });
  it('AC-269 sitemap 경로에 마감 상세 0, 열린 상세 전부', () => {
    const paths = new Set(sitePaths());
    for (const l of closed) expect(paths.has(`/g/${l.slug}/`), l.slug).toBe(false);
    for (const l of open) expect(paths.has(`/g/${l.slug}/`), l.slug).toBe(true);
  });
  it('AC-268 상세 화면은 마감일 때만 googlebot noindex를 넘긴다', () => {
    const src = readFileSync('src/pages/g/[slug].astro', 'utf8');
    expect(src).toMatch(/googleNoindex=\{closed\}/);
    const layout = readFileSync('src/layouts/Layout.astro', 'utf8');
    expect(layout).toMatch(/googleNoindex && <meta name="googlebot" content="noindex, follow" \/>/);
  });
});
