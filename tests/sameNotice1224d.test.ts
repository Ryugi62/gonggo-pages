import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// SPEC §69 12/24 밤 4차 — 짝 뽑기에서 통째로 빠져 있던 기업마당, 언스톱의 같은 공고
const slugs = new Set((JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as { slug: string }[]).map((l) => l.slug));
const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string }>;

describe('기업마당과 언스톱의 같은 공고', () => {
  const pairs: [string, string][] = [
    ['incpetrix-3-0-5a60fbe4', 'inceptrix-3-0-268f0974'], ['inceptrix-3-0-jain-university-devpost-c84747ca', 'inceptrix-3-0-268f0974'],
    ['samadhan-1-0-30e08fd4', 'samadhan-1-0-132462bd'], ['national-level-project-hackathon-7e74a152', 'vishwanova-2-0-3fcaf4ba'],
    ['design-heist-vice-city-ccd6a467', 'design-heist-vice-city-3e447a11'], ['code-1-out-a5ec4ad4', 'code-1-out-fbf58845'],
    ['project-zero-2027-international-36-hour-online-h-ba980602', 'project-zero-2027-international-36-hour-online-h-27247495'],
    ['2027-b357bfca', '2027-a04f11b6'], ['2027-c35c7f0e', '2027-3dba1a95'], // 수정 공고가 남는다
    ['2026-kca-01504f5f', '2026-kca-7d9badb3'], ['2026-0c0e3627', '2026-3467e90d'], ['g-bfed23a2', '2026-fc36c542'],
    ['2027-225c836b', '2027-6ce449a3'], ['2027-43ef1d80', '2027-f6cfc8f7'], ['2027-4c9db67e', '2027-3d9eb849'], // 기업마당과 K스타트업
    ['g-7779b064', 'ai-2026-ec4c33b8'],
  ];
  it.each(pairs)('%s의 옛 주소는 %s로 간다', (gone, keep) => {
    expect(slugs.has(gone)).toBe(false);
    expect(moved[gone]?.to).toBe(keep);
  });
  it('지역, 트랙, 회차, 분야가 다르면 둘 다 남는다', () => {
    for (const s of ['2027-cf55caba', '2027-e8d579e4', '2027-be24f0f9', '2027-h-e-b-central-market-b01b757c', '2027-central-market-h-e-b-2b14fe9f', 'seed-to-shelf-reap-powered-by-farmley-4a11221e', 'seed-to-shelf-sow-powered-by-farmley-0415b3d1', '2027-ict-ab5ac17a', '2027-ict-3b85542f']) expect(slugs.has(s)).toBe(true);
  });
});
