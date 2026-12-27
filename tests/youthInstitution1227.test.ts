import { expect, it } from 'vitest';
import { readListings } from '../src/adapters/listingWriter.ts';
import { noDateText } from '../src/domain/freshness.ts';
import { mergeListings } from '../src/application/mergeListings.ts';
import { applyDeadlineFix } from '../src/application/deadlineFix.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { dropShutNew } from '../scripts/open-list.ts';
const rows = readListings('data/listings.json').listings;
// 12/26 표에서 대학·기관 선정이나 기관 접수를 근거로 닫은 3쪽. 주관 기관 원문의 신청 주체가 대학·대학원.
const inst = ['ai-dad84e20', 'ai-7ceb5f0f', 'ott-fe1b1195'];
it('§85-9 기관만 신청하는 사업 3쪽은 개인이 신청하는 사업이 아니에요', () => {
  for (const s of inst) {
    const l = rows.find(x => x.slug === s)!;
    expect(l.rolling).toBe(false);
    expect(noDateText(l)).toBe('개인이 신청하는 사업이 아니에요');
    expect(mergeListings([], [{ ...l, rolling: true }])).toHaveLength(0);
  }
});
// 지역과학문화 역량강화(g-29a94e2c)는 같은 사업의 우리동네 과학클럽(세종테크노파크 2026-028호)이 세종시민 팀을 받아 개인도 참여한다.
it('개인이 참여하는 닫힌 온통청년 쪽은 접수가 끝났어요 그대로', () => {
  for (const s of ['g-29a94e2c', 'g-d8c16577', 'g-311bf61f', 'g-add67faa', 'g-762d66eb']) expect(noDateText(rows.find(x => x.slug === s)!)).toBe('접수가 끝났어요');
});
it('§85 지역과학문화 역량강화는 원문에서 확인한 닫힘 기록으로 다시 들어와도 열리지 않는다', () => {
  const l = rows.find(x => x.slug === 'g-29a94e2c')!;
  const fixes = readDeadlineFixes('data/deadline-fix.jsonl');
  expect(fixes.get(l.url)?.closed).toBe(true);
  const again = { ...l, rolling: true };
  expect(dropShutNew([again], [], fixes)).toHaveLength(0);
  expect(applyDeadlineFix([again], fixes)[0]!.rolling).toBe(false);
});
