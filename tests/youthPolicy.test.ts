import { expect, it } from 'vitest';
import { mergeListings } from '../src/application/mergeListings.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
const rows = readListings('data/listings.json').listings;
it('§85-9 신청 없는 정책은 재수집해도 열리지 않는다', () => {
  const policy = rows.find(x => x.name.includes('금왕산단'))!;
  expect(mergeListings([], [policy])).toHaveLength(0);
  expect(mergeListings([], [{ ...policy, name: '청년문화센터 입주자 모집', url: 'https://example.org/apply' }])).toHaveLength(1);
});
