import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sitePaths, allListings, today, nowHM, index, allWeeks, prepSlugs, bodyUrls } from '../src/adapters/site/data.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { isGoogleIndexableListing, isGoogleIndexableWeek } from '../src/domain/googleIndex.ts';
import type { PublicListing } from '../src/domain/listing.ts';

function sampleListing(overrides: Partial<PublicListing> = {}): PublicListing {
  return {
    slug: 'sample-1',
    name: '샘플 공모전',
    category: '공모전',
    kind: 'CONTEST',
    deadline: '2026-12-31',
    rolling: false,
    url: 'https://example.com/1',
    tags: ['대학생'],
    constraints: [],
    clauses: [],
    aiUse: 'UNSTATED',
    ...overrides,
  };
}

// SPEC §53 & §59 — 구글 색인 품질 집중: 마감 상세·빈 주간·빈약 상세는 sitemap 밖 + googlebot noindex(네이버 유지)
describe('§53·§59 구글 색인 집중', () => {
  const closed = allListings.filter((l) => l.deadline && !isOpen(l, today, nowHM));
  const openRich = allListings.filter((l) => isGoogleIndexableListing(l, today, nowHM, prepSlugs, bodyUrls));
  const openThin = allListings.filter((l) => (!l.deadline || isOpen(l, today, nowHM)) && !isGoogleIndexableListing(l, today, nowHM, prepSlugs, bodyUrls));

  it('AC-59-1 도메인 판정: 열린 + 고유 내용(자격·조항·상금·준비 틀)만 구글 색인 대상', () => {
    expect(isGoogleIndexableListing(sampleListing({ deadline: '2026-12-01', eligibilityQuote: '대학생 누구나' }), '2026-12-12')).toBe(false);
    expect(isGoogleIndexableListing(sampleListing(), '2026-12-12')).toBe(false);
    expect(isGoogleIndexableListing(sampleListing({ eligibilityQuote: '대학생 누구나' }), '2026-12-12')).toBe(true);
    // 12/22: 사이트 선택지 낱말만 있는 자격 칸은 고유 본문이 아니다 — 매일 자격 칸을 채워도 사이트맵이 얇은 쪽으로 불어나지 않는다(12/18 사이트맵 확대 보류)
    for (const q of ['대학생', '대학생, 직장인/일반인', '제한없음', 'Eligibility: Undergraduate, Postgraduate']) expect(isGoogleIndexableListing(sampleListing({ eligibilityQuote: q }), '2026-12-12'), q).toBe(false);
    expect(isGoogleIndexableListing(sampleListing({ prize: '총상금 1,000만원' }), '2026-12-12')).toBe(true);
    expect(isGoogleIndexableListing(sampleListing({ clauses: [{ kind: 'PRIZE', quote: '대상 300만원' }] }), '2026-12-12')).toBe(true);
    expect(isGoogleIndexableListing(sampleListing({ slug: 'in-prep' }), '2026-12-12', undefined, new Set(['in-prep']))).toBe(true);
    expect(isGoogleIndexableWeek(0)).toBe(false);
    expect(isGoogleIndexableWeek(1)).toBe(true);
  });

  it('표본 전제: 마감·열린 풍부·열린 빈약 상세가 모두 존재한다', () => {
    expect(closed.length).toBeGreaterThan(0);
    expect(openRich.length).toBeGreaterThan(0);
    expect(openThin.length).toBeGreaterThan(0);
  });

  it('AC-269·AC-59-2 sitemap 경로에 마감 상세 0, 빈약 상세 0, 0건 /w/ 0, 열린 풍부 상세 전부', () => {
    const paths = new Set(sitePaths());
    for (const l of closed) expect(paths.has(`/g/${l.slug}/`), l.slug).toBe(false);
    for (const l of openThin) expect(paths.has(`/g/${l.slug}/`), l.slug).toBe(false);
    for (const l of openRich) expect(paths.has(`/g/${l.slug}/`), l.slug).toBe(true);
    for (const w of allWeeks) {
      const cnt = index.byWeek.get(w)?.length ?? 0;
      expect(paths.has(`/w/${w}/`), `/w/${w}/ (cnt=${cnt})`).toBe(cnt > 0);
    }
  });

  it('AC-268·AC-59-3 상세·주간 화면은 googlebot noindex 조건을 Layout에 전달한다', () => {
    const slugSrc = readFileSync('src/pages/g/[slug].astro', 'utf8');
    expect(slugSrc).toMatch(/googleNoindex=\{!googleIndexable\}/);
    const weekSrc = readFileSync('src/pages/w/[week].astro', 'utf8');
    expect(weekSrc).toMatch(/googleNoindex=\{!isGoogleIndexableWeek\(items\.length\)\}/);
    const indexPageSrc = readFileSync('src/components/IndexPage.astro', 'utf8');
    expect(indexPageSrc).toMatch(/googleNoindex/);
    const layout = readFileSync('src/layouts/Layout.astro', 'utf8');
    expect(layout).toMatch(/googleNoindex && <meta name="googlebot" content="noindex, follow" \/>/);
  });
});

describe('§66 원문 내용이 없는 얇은 상세', () => {
  const q = '대학생과 대학원생 누구나 참가할 수 있어요';
  it('옮긴 내용이 있으면 대상, 없으면 그 공고만의 글이 120자는 돼야 한다', () => {
    const l = sampleListing({ eligibilityQuote: q });
    expect(isGoogleIndexableListing(l, '2026-12-12', undefined, undefined, new Set([l.url]))).toBe(true);
    expect(isGoogleIndexableListing(l, '2026-12-12', undefined, undefined, new Set())).toBe(false);
    expect(isGoogleIndexableListing(sampleListing({ eligibilityQuote: q.repeat(6) }), '2026-12-12', undefined, undefined, new Set())).toBe(true);
  });
  it('내용이 있다는 까닭만으로 대상을 늘리지 않는다(사이트맵 확대 보류)', () => {
    const l = sampleListing();
    expect(isGoogleIndexableListing(l, '2026-12-12', undefined, undefined, new Set([l.url]))).toBe(false);
  });
});
