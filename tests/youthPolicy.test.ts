import { expect, it } from 'vitest';
import { mergeListings } from '../src/application/mergeListings.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
const rows = readListings('data/listings.json').listings;
it('§85-9 신청 없는 정책은 재수집해도 열리지 않는다', () => {
  const policy = rows.find(x => x.name.includes('금왕산단'))!;
  expect(mergeListings([], [policy])).toHaveLength(0);
  expect(mergeListings([], [{ ...policy, name: '청년문화센터 입주자 모집', url: 'https://example.org/apply' }])).toHaveLength(1);
});
import { noDateText } from '../src/domain/freshness.ts';
it('§85-9 개인 접수 미확인과 학교 대상 구분', () => {
  expect(noDateText(rows.find(x => x.slug === 'g-46dc76fe')!)).toBe('개인 신청을 받고 있는지 확인하지 못했어요');
  expect(noDateText(rows.find(x => x.slug === 'g-6ec3706b')!)).toBe('개인이 신청하는 사업이 아니에요');
});
it('바우처 재수집 시 공식 기한 유지', () => {
  const voucher = rows.find(x => x.slug === 'g-32b290f2')!;
  expect(mergeListings([], [{ ...voucher, rolling:true, deadline:null, deadlineTime:null }])[0]).toMatchObject({rolling:false, deadline:'2027-12-10', deadlineTime:'23:59'});
});
