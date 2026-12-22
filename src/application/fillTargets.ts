// SPEC §60 개정(12/22) — 원문 자격 칸을 받을 공고 고르기. 순수 함수.
import type { PublicListing } from '../domain/listing.ts';
import { fillSiteOf } from '../domain/fillExtract.ts';
import { isOpen } from '../domain/freshness.ts';

/** 새 공고 먼저, 그다음 이미 공개한 열린 공고. skip = 이미 채웠거나 최근에 칸이 없다고 확인한 주소 */
export function fillTargets(fresh: PublicListing[], published: PublicListing[], today: string, skip: ReadonlySet<string>): PublicListing[] {
  const have = new Set(published.filter((l) => l.eligibilityQuote).map((l) => l.url));
  const known = new Set(published.map((l) => l.url));
  const seen = new Set<string>();
  return [...fresh.filter((l) => !known.has(l.url)), ...fresh, ...published].filter((l) => {
    if (seen.has(l.url) || skip.has(l.url) || have.has(l.url) || l.eligibilityQuote || !fillSiteOf(l.url) || !isOpen(l, today)) return false;
    return !!seen.add(l.url);
  });
}
