import { isClosed } from './freshness.ts';
import type { PublicListing } from './listing.ts';

/** 사이트가 정해 둔 선택지 낱말만 있는 자격 칸(「대학생, 일반인」「제한없음」「Eligibility: Undergraduate, …」) — 수백 공고가 같은 글자라 고유 본문이 아니다. */
const CELL_WORDS = /^Eligibility:.*$|동 연령대 청소년|제한\s*없음|어린이|초등학생|중학생|고등학생|청소년|대학생|대학원생|직장인|일반인|기타|[\s,·/]/g;
const isCellOnly = (quote: string): boolean => quote.trim().replace(CELL_WORDS, '') === '';

/**
 * SPEC §53·§59 — 구글 색인 집중 판정(도메인 순수 함수, I/O 없음).
 * 열려 있고 고유 본문(자격 인용·조항·상금·준비 틀 중 하나 이상)이 있는 공고만 구글 색인·사이트맵 대상으로 삼는다.
 * 마감되었거나 고유 본문이 비어 있는 빈약 상세는 HTML은 유지하되 googlebot에만 noindex, follow를 부여한다(네이버 유지).
 */
export function isGoogleIndexableListing(
  l: Pick<PublicListing, 'slug' | 'url' | 'deadline' | 'deadlineTime' | 'eligibilityQuote' | 'clauses' | 'prize'> & { rolling?: boolean },
  today: string,
  nowHM?: string,
  prepSlugs?: ReadonlySet<string>,
  bodyUrls?: ReadonlySet<string>,
): boolean {
  if (isClosed(l, today, nowHM)) return false;
  const hasElig = Boolean(l.eligibilityQuote && !isCellOnly(l.eligibilityQuote));
  const hasClauses = Array.isArray(l.clauses) && l.clauses.length > 0;
  const hasPrize = Boolean(l.prize && l.prize.trim().length > 0);
  const hasPrep = Boolean(prepSlugs && prepSlugs.has(l.slug));
  if (!(hasElig || hasClauses || hasPrize || hasPrep)) return false;
  // SPEC §66 — 원문 내용을 못 옮긴 공고는 그 공고만의 글이 한 줄뿐인 쪽이 많다. 120자가 안 되면 구글에는 내지 않는다(대상을 늘리는 규칙은 아니다)
  if (!bodyUrls || bodyUrls.has(l.url)) return true;
  return (hasElig ? l.eligibilityQuote!.length : 0) + (l.prize?.length ?? 0) + (l.clauses ?? []).reduce((n, c) => n + c.quote.length, 0) >= 120;
}

/** SPEC §59 — 열린 공고가 1건 이상인 주간 목록(/w/<week>/)만 구글 색인·사이트맵 대상(0건 Soft 404 제외). */
export function isGoogleIndexableWeek(itemCount: number): boolean {
  return itemCount > 0;
}
