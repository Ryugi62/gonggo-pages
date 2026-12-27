// SPEC §60 개정(12/22) — 원문에서 받은 자격 칸을 이미 공개한 공고에도 넣는다. 매일 공급은 옛 값을 지키느라(keepPrev) 처음에 빈 칸이 끝까지 비어 있었다.
import type { PublicListing } from '../domain/listing.ts';
import { sanitizeQuote } from '../domain/extract.ts';
import { bornYear, parseConstraints, tagsFor } from '../domain/eligibility.ts';

/** fill = url → 원문 자격 칸. 이미 인용이 있는 공고는 그대로, 채운 공고는 조건·칩도 다시 읽는다. */
export function applyFill(listings: PublicListing[], fill: ReadonlyMap<string, string>): PublicListing[] {
  return listings.map((l) => {
    if (l.eligibilityQuote || !fill.has(l.url)) return l;
    const eligibilityQuote = sanitizeQuote(fill.get(l.url)!);
    if (!eligibilityQuote) return l;
    const constraints = parseConstraints(eligibilityQuote, l.name, bornYear(l.deadline));
    return { ...l, eligibilityQuote, constraints, tags: tagsFor(eligibilityQuote, l.name, constraints), clauses: l.clauses.filter((c) => c.quote !== eligibilityQuote) };
  });
}
