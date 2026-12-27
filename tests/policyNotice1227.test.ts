import { expect, it } from 'vitest';
import { readListings } from '../src/adapters/listingWriter.ts';
import { policyNotice } from '../src/domain/youthPolicy.ts';
import { searchDescription } from '../src/domain/searchLanding.ts';
import { axisFacts } from '../src/domain/readFacts.ts';
const rows = readListings('data/listings.json').listings;
const noticed = rows.filter((l) => policyNotice(l));
it('§99 AC-99-3 안내가 있는 쪽의 공유 설명은 접수 끝남 대신 같은 안내를 쓴다', () => {
  expect(noticed.length).toBeGreaterThan(30);
  for (const l of noticed) {
    expect(searchDescription(l), l.slug).toContain(policyNotice(l)!);
    expect(searchDescription(l), l.slug).not.toContain('접수 끝남');
  }
  expect(searchDescription(rows.find((l) => l.slug === 'g-29a94e2c')!)).toContain('접수 끝남');
});
it('§99 AC-99-2 안내가 있는 쪽의 읽는 법에는 이미 끝난 공고라는 줄이 없다', () => {
  for (const l of noticed) expect(axisFacts(l, '2026-12-27').polish, l.slug).toBe('');
  expect(axisFacts(rows.find((l) => l.slug === 'g-29a94e2c')!, '2026-12-27').polish).toContain('이미 끝난 공고');
});
