// U5 찾기(화면명세 §7) — 검색칸 + 칩 한 줄(전체·공모전·지원사업) + 순서 토글의 순수 규칙, 팀 대회 판별.
// 화면 글자는 core SCREEN_COPY.find. 이 파일은 DOM을 모른다(목록은 열린 공고 pool 그대로).
import { SCREEN_COPY, judgeEligibility, cleanName, type Listing, type Conditions } from '@gonggokok/core';

/** 카드·목록 제목 — core cleanName 한 곳(꼬리표·마감 괄호·이모지 걷음). 상세 화면 제목은 원문 이름 그대로 */
export const cleanTitle = (name: string): string => cleanName(name);   // core 8fcfe7f가 이모지·국기를 먼저 걷는다 — 문 쪽 임시 걷기는 걷었다(12/08 5회차)

// 번들 스크립트는 domain·application만 import한다(AC-64) — 화면이 쓰는 core 글자·판정·타입은 여기서 한 번 더 내보낸다
export const FIND_COPY = SCREEN_COPY.find;
export type { Listing, Conditions };
/** 행 배지 「내 조건 맞아요」 — core 자격 판정이 「맞음」일 때만 */
export const isFit = (l: Listing, c: Conditions): boolean => judgeEligibility(l, c) === '맞음';

// 찾기 규칙 한 벌은 core findRules(12/08 b7e3511) — 세 문이 같은 것을 import한다. 문 쪽 복사본 0.
// 번들 스크립트(domain·application만 import, AC-64)가 쓰도록 여기서 한 번 더 내보낸다.
export {
  FIND_CHIPS, FILTER_CATEGORIES, FILTER_DUES, chipOfListing, sortChipLabel, activeFilterCount, inDueRange,
  findQueryToSearch, findQueryFromSearch, serializeFind, parseFind, FIND_PAGE, FIND_AUTO, FIND_SORT_LINE, findRows,
} from '@gonggokok/core';
export type { FindChip, FindSort, FindDue, FindQuery } from '@gonggokok/core';

const TEAM_JOIN = /팀|\d\s*인\s*(?:이내|이하)|teams?\b|members/i;
/** 근로자·고용 인원 문장의 「5인 이상」은 참가 팀 크기가 아니다 */
const HEADCOUNT = /근로자|고용|직원|임직원|종업원/;
/** 팀으로 내는 대회 — 공모전·해커톤의 TEAM 조항 원문에 팀 참가 문장이 있을 때만(「팀원 찾기」가 의미 있는 곳) */
export function isTeamContest(l: Pick<Listing, 'category' | 'clauses'>): boolean {
  if (l.category !== '공모전' && l.category !== '해커톤') return false;
  return l.clauses.some((c) => c.kind === 'TEAM' && TEAM_JOIN.test(c.quote) && !HEADCOUNT.test(c.quote));
}
