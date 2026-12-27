import { expect, it } from 'vitest';
import { readListings } from '../src/adapters/listingWriter.ts';
import { noDateText } from '../src/domain/freshness.ts';
import { mergeListings } from '../src/application/mergeListings.ts';
const rows = readListings('data/listings.json').listings;
// 12/26 표에서 대학·기관 선정이나 기관 접수를 근거로 닫은 4쪽. 주관 기관 원문의 신청 주체가 대학·대학원·단체·기관.
const inst = ['ai-dad84e20', 'ai-7ceb5f0f', 'ott-fe1b1195', 'g-29a94e2c'];
it('§85-9 기관만 신청하는 사업 4쪽은 개인이 신청하는 사업이 아니에요', () => {
  for (const s of inst) {
    const l = rows.find(x => x.slug === s)!;
    expect(l.rolling).toBe(false);
    expect(noDateText(l)).toBe('개인이 신청하는 사업이 아니에요');
    expect(mergeListings([], [{ ...l, rolling: true }])).toHaveLength(0);
  }
});
it('개인이 참여하는 닫힌 온통청년 쪽은 접수가 끝났어요 그대로', () => {
  for (const s of ['g-d8c16577', 'g-311bf61f', 'g-add67faa', 'g-762d66eb']) expect(noDateText(rows.find(x => x.slug === s)!)).toBe('접수가 끝났어요');
});
