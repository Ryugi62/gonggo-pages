// U5 찾기(화면명세 §7) — 검색칸 + 칩 한 줄(전체·공모전·지원사업) + 순서 토글의 순수 규칙, 팀 대회 판별.
// 화면 글자는 core SCREEN_COPY.find. 이 파일은 DOM을 모른다(목록은 열린 공고 pool 그대로).
import { SCREEN_COPY, judgeEligibility, cleanName, type Listing, type Conditions } from '@gonggokok/core';
import { isOpen } from '../domain/freshness.ts';
import { dueText } from '../domain/tracks.ts';

type When = { deadline: string | null; deadlineTime?: string | null };
/** 지금 열린 줄만 — 오늘 마감이고 적힌 시각이 지났으면 뺀다. 홈 목록·건수·달력·필터 건수·저장 목록이 이 함수 하나를 거친다 */
export const openRowsNow = <T extends When>(rows: readonly T[], now: { today: string; hm: string }): T[] =>
  rows.filter((l) => !l.deadline || isOpen({ deadline: l.deadline, deadlineTime: l.deadlineTime, rolling: false }, now.today, now.hm));
/** 행의 마감 글자 — 서버가 먼저 그리는 RelatedRows와 같은 함수(domain dueText) */
export const whenText = dueText;

/** 카드·목록 제목 — core cleanName 한 곳(꼬리표·마감 괄호·이모지 걷음). 상세 화면 제목은 원문 이름 그대로 */
export const cleanTitle = (name: string): string => cleanName(name);   // core 8fcfe7f가 이모지·국기를 먼저 걷는다 — 문 쪽 임시 걷기는 걷었다(12/08 5회차)

// 번들 스크립트는 domain·application만 import한다(AC-64) — 화면이 쓰는 core 글자·판정·타입은 여기서 한 번 더 내보낸다
export const FIND_COPY = SCREEN_COPY.find;
export type { Listing, Conditions };
/** 주소에서 찾기 조건(q·c·s)만 뺀 나머지(§93). 뺄 것이 없으면 받은 글 그대로 */
export function withoutFindQuery(search: string): string {
  const p = new URLSearchParams(search), keys = ['q', 'c', 's', 't'];
  if (!keys.some((k) => p.has(k))) return search;
  for (const k of keys) p.delete(k);
  const rest = p.toString();
  return rest ? `?${rest}` : '';
}
/** 필터 화면에서 보기를 눌러 돌아왔다는 표시(§93). 찾기 화면은 이때만 주소의 옛 조건 대신 저장한 조건을 쓴다. 30초 지난 표시는 버린다 */
export const FIND_FROM_FILTER_KEY = 'gk_find_from_filter';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function markFromFilter(s: Store, now = Date.now()): void { try { s.setItem(FIND_FROM_FILTER_KEY, String(now)); } catch { /* 못 적어도 찾기는 열린다 */ } }
export function takeFromFilter(s: Store, now = Date.now()): boolean {
  let v: string | null = null;
  try { v = s.getItem(FIND_FROM_FILTER_KEY); s.removeItem(FIND_FROM_FILTER_KEY); } catch { return false; }
  const t = Number(v);
  return !!v && Number.isFinite(t) && now - t >= 0 && now - t < 30_000;
}
/** 검색어가 있는 0건 빈 상태의 해결 한 줄(원인+해결, 17회차 r1). 검색어가 없으면 null */
export const searchEmptyLine = (q: string): string | null => (q.trim() ? '검색어를 바꾸거나 낱말 전체로 찾아 보세요' : null);
/** 행 배지 「내 조건 맞아요」 — core 자격 판정이 「맞음」일 때만 */
export const isFit = (l: Listing, c: Conditions): boolean => judgeEligibility(l, c) === '맞음';

// 찾기 규칙 한 벌은 core findRules(12/08 b7e3511) — 세 문이 같은 것을 import한다. 문 쪽 복사본 0.
// 번들 스크립트(domain·application만 import, AC-64)가 쓰도록 여기서 한 번 더 내보낸다.
export {
  DATE_KEY, moveMonth, deadlineGrid, calendarState, createSearchShelf, EXPLORE_FACETS, FACET_NOTE, facetLabel, FIND_CHIPS, FILTER_CATEGORIES, FILTER_DUES, chipOfListing, sortChipLabel, activeFilterCount, inDueRange,
  FIND_SORTS, findQueryToSearch, findQueryFromSearch, serializeFind, parseFind, FIND_PAGE, FIND_AUTO, FIND_SORT_LINE, findRows,
} from '@gonggokok/core';
export { AI_POLISH_LABEL } from '@gonggokok/core';
export type { FindChip, FindSort, FindDue, FindQuery } from '@gonggokok/core';
import { FIND_CHIPS as CHIPS, FILTER_CATEGORIES as CATS, FILTER_DUES as DUES, type FindQuery as Query, type FindChip as Chip, type FindDue as Due } from '@gonggokok/core';

/** 필터 페이지에서 고른 값 중 결과 위 칩(전체·공모전·지원사업)에 없는 것(대외활동·해커톤·마감 범위)을 한 칸에 합쳐 켠다 — 칩 3 + 순서 1 + 이 칸 1 = 5(브리프 1: ≤5).
 *  보이는 칩이 켜지는 분류는 그 칩이 맡는다. 누르면 clear 값만 풀린다(웹 11회차 장부: 필터 뒤 칩 안 켜짐) */
export function appliedChip(q: Query): { label: string; clear: { chip?: Chip; due?: Due } } | null {
  const hiddenCat = q.chip !== 'all' && !CHIPS.some((c) => c.id === q.chip) ? CATS.find((c) => c.id === q.chip)?.label ?? null : null;
  const dueOn = q.due && q.due !== 'all' ? DUES.find((d) => d.id === q.due)?.label ?? null : null;
  if (!hiddenCat && !dueOn) return null;
  return { label: [hiddenCat, dueOn].filter(Boolean).join(' · '), clear: { ...(hiddenCat ? { chip: 'all' as Chip } : {}), ...(dueOn ? { due: 'all' as Due } : {}) } };
}

const TEAM_JOIN = /팀|\d\s*인\s*(?:이내|이하)|teams?\b|members/i;
/** 근로자·고용 인원 문장의 「5인 이상」은 참가 팀 크기가 아니다 */
const HEADCOUNT = /근로자|고용|직원|임직원|종업원/;
/** 팀으로 내는 대회 — 공모전·해커톤의 TEAM 조항 원문에 팀 참가 문장이 있을 때만(「팀원 찾기」가 의미 있는 곳) */
export function isTeamContest(l: Pick<Listing, 'category' | 'clauses'>): boolean {
  if (l.category !== '공모전' && l.category !== '해커톤') return false;
  return l.clauses.some((c) => c.kind === 'TEAM' && TEAM_JOIN.test(c.quote) && !HEADCOUNT.test(c.quote));
}

/** 찾기에서 아무것도 안 고른 상태인가. 폰은 차례만 바꿔도 고른 것(주제별 첫 화면에는 차례가 없다), PC는 첫 주제 목록이 그 차례를 따른다 */
export const nothingPicked = (q: Query, phone: boolean): boolean =>
  !q.shelf && !q.text.trim() && q.chip === 'all' && (q.due ?? 'all') === 'all' && !q.topic && !q.audience && (!phone || q.sort === 'prep');
