import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { catalogRows, detailDoc, statusDoc, newOpenSlugs, kstIso, mergeNewSlugs } from '../src/application/appData.ts';
import type { PublicListing } from '../src/domain/listing.ts';

// SPEC §60 AC-60-3 — 빌드가 내는 앱 자료(app-data)·상태 파일
const base = {
  kind: '공모', deadlineTime: null, url: 'https://a.example/x', organizer: '주최사', prize: '상금 100만원', eligibilityQuote: '대학생 누구나',
  tags: [], constraints: {}, clauses: [], aiUse: 'UNSTATED',
} as unknown as PublicListing;
const L = (o: Partial<PublicListing>): PublicListing => ({ ...base, slug: 's', name: 'n', category: '공모전', deadline: '2026-12-20', rolling: false, ...o }) as PublicListing;
const TODAY = '2026-12-15';
const listings = [
  L({ slug: 'open-1', name: '열린 공고', deadline: '2026-12-20' }),
  L({ slug: 'rolling-1', name: '상시 공고', deadline: null, rolling: true }),
  L({ slug: 'closed-1', name: '닫힌 공고', deadline: '2026-12-01' }),
];

describe('AC-60-3 앱 자료', () => {
  it('목록은 열린 공고만, 앱 CatalogRow 꼴 키만', () => {
    const rows = catalogRows(listings, TODAY);
    expect(rows.map((r) => r.slug)).toEqual(['open-1', 'rolling-1']);
    expect(Object.keys(rows[0]).sort()).toEqual(['aiUse', 'category', 'deadline', 'deadlineTime', 'hasEligibility', 'name', 'organizer', 'prize', 'rolling', 'shelf', 'slug', 'target']); // §64 목록 행 비교 줄 — 혜택(prize)·대상(target 「대학생 · 청년」, 없으면 null) // 12/15 앱 5차 r2 — 오늘 08:59 마감이 앱 목록에 「오늘 마감」으로 남음 → 마감 시각(KST)을 목록 행에도
  });
  it('상세는 열린 공고의 정해진 키만(내부 키 없음)', () => {
    const d = detailDoc(listings[0]);
    expect(Object.keys(d).sort()).toEqual(['aiUse', 'category', 'deadline', 'deadlineTime', 'eligibilityQuote', 'name', 'organizer', 'prize', 'raw', 'rolling', 'shelf', 'slug', 'url']); // raw = 공개 레코드(PublicListing) — 12/15 앱 준비 틀
  });
  it('가격 숫자 0 — 가격 키·Pro 요금 문구 없음', () => {
    const s = JSON.stringify([catalogRows(listings, TODAY), detailDoc(listings[0])]);
    expect(s).not.toMatch(/"[^"]*(price|fee|amount)[^"]*":|(4,?900|9,?900)\s*원|월\s*\d/i);
  });
  it('상태 파일: 건수·새 slug·채널', () => {
    const st = statusDoc({ listings, today: TODAY, now: new Date('2026-12-14T21:12:03Z'), newSlugs: ['open-1'], channels: { wevity: { n: 3, error: null } } });
    expect(st).toEqual({ generatedAt: '2026-12-15T06:12:03+09:00', open: 2, total: 3, newSlugs: ['open-1'], channels: { wevity: { n: 3, error: null } } });
  });
  it('KST ISO', () => expect(kstIso(new Date('2026-12-15T00:00:00Z'))).toBe('2026-12-15T09:00:00+09:00'));
});

describe('새 열린 slug', () => {
  it('옛 목록에 없던 열린 것만', () => {
    const prev = [listings[2]];
    expect(newOpenSlugs(prev, listings, TODAY)).toEqual(['open-1', 'rolling-1']);
    expect(newOpenSlugs(listings, listings, TODAY)).toEqual([]);
  });
  it('같은 날 두 번 돌려도 앞 회차 새 slug를 잃지 않는다', () => {
    expect(mergeNewSlugs({ date: TODAY, slugs: ['a'] }, ['b'], TODAY)).toEqual({ date: TODAY, slugs: ['a', 'b'] });
    expect(mergeNewSlugs({ date: '2026-12-14', slugs: ['a'] }, ['b'], TODAY)).toEqual({ date: TODAY, slugs: ['b'] });
    expect(mergeNewSlugs(null, ['b'], TODAY)).toEqual({ date: TODAY, slugs: ['b'] });
  });
});

describe('detailDoc raw — 앱이 새 공고의 준비 틀 후보를 같은 함수로 만든다(12/15 앱 검수: 원격 slug 초안 단추 막다른 길)', () => {
  it('상세 JSON에 공고 원본 레코드(raw)가 그대로 실린다', async () => {
    const { detailDoc } = await import('../src/application/appData.ts');
    const l = { slug: 's1', name: 'n', organizer: 'o', category: '공모전', deadline: '2026-12-31', tags: ['대학생'], eligibilityQuote: 'q', aiUse: 'UNSTATED', url: 'https://x' } as never;
    const d = detailDoc(l) as { raw?: { slug: string; tags: string[] } };
    expect(d.raw?.slug).toBe('s1');
    expect(d.raw?.tags).toEqual(['대학생']);
  });
});

describe('§64 AI 금지 유실 0 — app-data도 웹 화면과 같은 원문 금지(core applyAiBan) 반영', () => {
  it('kit에 금지 인용이 있는 공고는 목록·상세 JSON 모두 FORBIDDEN(12/16 실측: 웹 상세 금지 22건이 app-data엔 규정 없음)', async () => {
    const { appDataListings } = await import('../src/application/appData.ts');
    const l = { ...base, slug: 'ban-1', aiUse: 'UNSTATED' } as never;
    const out = appDataListings([l], { 'ban-1': { aiBanQuote: 'AI 생성물 제출 불가' } });
    expect(out[0]!.aiUse).toBe('FORBIDDEN');
    expect(appDataListings([l], null)[0]!.aiUse).toBe('UNSTATED');
  });
  it('app-data 스크립트가 appDataListings를 거친다', () => {
    expect(readFileSync('scripts/app-data.ts', 'utf8')).toMatch(/appDataListings\(/);
  });
});
