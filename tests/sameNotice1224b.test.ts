import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// SPEC §69 12/24 밤 2차 — 이름을 아예 바꿔 올린 같은 공고(주최나 원문 홈페이지가 같은 짝)는 사람이 정해 same-notice.json에 넣고 합친다
const listings = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as { slug: string }[];
const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string }>;
const live = new Set(listings.map((l) => l.slug));

describe('이름이 달라 빠졌던 같은 공고', () => {
  const pairs: [string, string][] = [
    ['g-4f16df0f', '50-a53020fc'], // 프뢰벨 가족사랑 공모전 ‖ 창립 50주년 기념 가족사랑 공모전
    ['g-79c3404f', '23-5-n-east-of-taiwan-23-5-n-international-touri-c795827c'], // 국제 관광 시간제한 영상 ‖ 대만의 동쪽 23.5°N
    ['ai-2027-3-727ebf33', 'dobogo-ai-series-awards-2027-ai-2027-d50a8657'], // 도보고 드라마 어워즈 ‖ Dobogo AI Series Awards
    ['g-5d78ce94', 'g-376b3eb8'], // 상시: 오픈스카이 대학생 멘토
    ['g-44a9855c', 'g-5d7bfaeb'], // 상시: 천안 유기견 보호소 봉사
    ['g-8b264ec8', 'la-c40dadf2'], // 상시: 유기견 해외이동 봉사
    ['2027-cb86f773', '2027-21e2106b'], // 신촌 청년푸드스토어: 기업마당과 K스타트업
  ];
  it.each(pairs)('%s는 사라지고 옛 주소가 %s로 간다', (gone, keep) => {
    expect(live.has(gone)).toBe(false);
    expect(live.has(keep)).toBe(true);
    expect(moved[gone]?.to).toBe(keep);
  });
  it('주최가 같아도 다른 공고는 둘 다 남는다', () => {
    for (const s of ['10-76b3f281', '2027-14bff6c3', 'g-1fa3b387', 'g-40f97bfa', '2-8a766b7b', '2-3d0f2da8']) expect(live.has(s)).toBe(true);
  });
});
