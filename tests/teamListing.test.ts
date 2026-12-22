// §64 — 팀원 요청이 「어느 공고의 요청인지」를 받는 사람·보낸 사람 모두에게 보인다(12/16 3판 실측). 모집 저장 때 공고(slug·이름)를 싣는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { requestListingLink, recruitListingBody } from '../src/application/teamClient.ts';

describe('요청 카드의 공고 줄', () => {
  it('공고가 있으면 「공고 · 이름」 + 상세 주소, 없으면 null', () => {
    expect(requestListingLink({ listingSlug: 'ai-1', listingName: '대학생 AI 공모전' })).toEqual({ text: '공고 · 대학생 AI 공모전', href: '/g/ai-1/' });
    expect(requestListingLink({ listingSlug: null, listingName: null })).toBeNull();
    expect(requestListingLink({})).toBeNull();
  });
  it('slug 꼴이 아니면 링크를 만들지 않는다', () => {
    expect(requestListingLink({ listingSlug: '../x', listingName: 'x' })).toBeNull();
  });
});

describe('모집 저장 본문', () => {
  it('공고를 고른 길이면 listingSlug·listingName을 싣고, 아니면 null', () => {
    expect(recruitListingBody({ slug: 'ai-1', name: '대학생 AI 공모전' })).toEqual({ listingSlug: 'ai-1', listingName: '대학생 AI 공모전' });
    expect(recruitListingBody(null)).toEqual({ listingSlug: null, listingName: null });
  });
  it('TeamHub: 모집 저장에 공고를 싣고, 받은·보낸 요청 카드에 공고 줄', () => {
    const hub = readFileSync('src/components/TeamHub.astro', 'utf8');
    expect(hub).toMatch(/client\.saveRecruit\(fields, '', .*await listingForRecruit\(\)\)/);
    expect((hub.match(/requestListingLink\(r\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe('공고별 모집 — ?g= 유지·이전 공고 모집 재사용 0(12/16 19:27 사용자 확인 요청)', () => {
  it('모집이 없거나, 지금 고른 공고(?g=)와 모집의 공고가 다르면 분야 단계로(새 공고로 다시 저장)', async () => {
    const { needsNewRecruit } = await import('../src/application/teamClient.ts');
    expect(needsNewRecruit(null, 'b-2')).toBe(true);
    expect(needsNewRecruit({ listingSlug: 'a-1' }, 'b-2')).toBe(true);
    expect(needsNewRecruit({ listingSlug: 'b-2' }, 'b-2')).toBe(false);
    expect(needsNewRecruit({ listingSlug: null }, 'b-2')).toBe(true);
    expect(needsNewRecruit({ listingSlug: 'a-1' }, null)).toBe(false);   // 공고를 고르지 않고 온 길은 지금 모집 그대로
  });
  it('프로필 만들기로 갔다 와도 ?g= 가 주소로 이어진다(/team/me/?g= → /team/?saved=1&g=)', async () => {
    const { teamPathWithListing } = await import('../src/application/teamClient.ts');
    expect(teamPathWithListing('/team/me/', 'b-2')).toBe('/team/me/?g=b-2');
    expect(teamPathWithListing('/team/?saved=1', 'b-2')).toBe('/team/?saved=1&g=b-2');
    expect(teamPathWithListing('/team/me/', null)).toBe('/team/me/');
    expect(teamPathWithListing('/team/me/', '../x')).toBe('/team/me/');
    const hub = readFileSync('src/components/TeamHub.astro', 'utf8');
    const prof = readFileSync('src/components/TeamProfile.astro', 'utf8');
    expect(hub).toMatch(/needsNewRecruit\(recruit, /);
    expect(hub).toMatch(/teamPathWithListing\('\/team\/me\/'/);
    expect(prof).toMatch(/teamPathWithListing\('\/team\/\?saved=1'/);
    expect(hub).toContain('id="need-listing"');   // 분야 단계에 어느 공고의 모집인지 한 줄
  });
});
