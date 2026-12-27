// SPEC §97 — K-Startup은 목록과 조회 서비스에 마감 날짜만 있고 시각은 상세의 신청기간 칸에만 있다. 시각을 아직 모르는 열린 공고를 마감이 가까워도, 최근에 봤어도 대조한다. 순수.
import type { PublicListing } from '../src/domain/listing.ts';
import { isOpen } from '../src/domain/freshness.ts';

const KS = /^https?:\/\/www\.k-startup\.go\.kr\//;
/** fresh의 줄에는 늘 시각이 없어, 같은 주소가 같은 날짜와 시각으로 이미 실려 있으면 뺀다. 날짜가 바뀐 공고는 다시 본다 */
export function untimedKstartup(fresh: PublicListing[], published: PublicListing[], today: string, taken: ReadonlySet<string> = new Set()): PublicListing[] {
  const key = (l: PublicListing) => `${l.url} ${l.deadline}`;
  const timed = new Set(published.filter((l) => l.deadlineTime).map(key)), used = new Set(taken);
  return [...published, ...fresh].filter((l) => KS.test(l.url) && !l.rolling && !!l.deadline && !timed.has(key(l)) && isOpen(l, today) && !used.has(l.url) && !!used.add(l.url));
}
