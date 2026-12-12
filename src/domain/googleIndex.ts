import { isOpen } from './freshness.ts';
import type { PublicListing } from './listing.ts';

/**
 * SPEC §53·§59 — 구글 색인 집중 판정(도메인 순수 함수, I/O 없음).
 * 열려 있고 고유 본문(자격 인용·조항·상금·준비 틀 중 하나 이상)이 있는 공고만 구글 색인·사이트맵 대상으로 삼는다.
 * 마감되었거나 고유 본문이 비어 있는 빈약 상세는 HTML은 유지하되 googlebot에만 noindex, follow를 부여한다(네이버 유지).
 */
export function isGoogleIndexableListing(
  l: Pick<PublicListing, 'slug' | 'deadline' | 'deadlineTime' | 'eligibilityQuote' | 'clauses' | 'prize'>,
  today: string,
  nowHM?: string,
  prepSlugs?: ReadonlySet<string>,
): boolean {
  if (l.deadline && !isOpen(l, today, nowHM)) return false;
  const hasElig = Boolean(l.eligibilityQuote && l.eligibilityQuote.trim().length > 0);
  const hasClauses = Array.isArray(l.clauses) && l.clauses.length > 0;
  const hasPrize = Boolean(l.prize && l.prize.trim().length > 0);
  const hasPrep = Boolean(prepSlugs && prepSlugs.has(l.slug));
  return hasElig || hasClauses || hasPrize || hasPrep;
}

/** SPEC §59 — 열린 공고가 1건 이상인 주간 목록(/w/<week>/)만 구글 색인·사이트맵 대상(0건 Soft 404 제외). */
export function isGoogleIndexableWeek(itemCount: number): boolean {
  return itemCount > 0;
}
