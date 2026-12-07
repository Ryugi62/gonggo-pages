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

export type FindChip = 'all' | 'contest' | 'support' | 'activity';
export type FindSort = 'soon' | 'late';
/** 마감 범위 — 필터 페이지에서 고른다(이번 주=일요일까지·이번 달=달 말까지·전체) */
export type FindDue = 'all' | 'week' | 'month';
export interface FindQuery { text: string; chip: FindChip; sort: FindSort; due?: FindDue }

/** 결과 위 칩 — 글자는 core. 「순서」는 칩이 아니라 토글 버튼이라 여기 없다(칩 3 + 순서 1 = 4 ≤ 5) */
export const FIND_CHIPS: ReadonlyArray<{ id: FindChip; label: string }> = [
  { id: 'all', label: SCREEN_COPY.find.chipAll! },
  { id: 'contest', label: SCREEN_COPY.find.chipContest! },
  { id: 'support', label: SCREEN_COPY.find.chipSupport! },
];

/** 이 공고가 속한 칩 — 공모전 = 공모전 칩, 지원사업 = 지원사업 칩, 해커톤·나머지는 전체에만(분류 그대로, 12/07 재검수) */
export const chipOfListing = (l: Pick<Listing, 'category'>): FindChip => (l.category === '공모전' ? 'contest' : l.category === '지원사업' ? 'support' : l.category === '대외활동' ? 'activity' : 'all');

/** 필터 페이지 분류 선택지 — 결과 위 칩(전체·공모전·지원사업)에 대외활동을 더한 것. 글자는 core(chipAll·chipContest·chipSupport)에 필터 쪽 「대외활동」 */
export const FILTER_CATEGORIES: ReadonlyArray<{ id: FindChip; label: string }> = [...FIND_CHIPS, { id: 'activity', label: '대외활동' }];
export const FILTER_DUES: ReadonlyArray<{ id: FindDue; label: string }> = [{ id: 'week', label: '이번 주' }, { id: 'month', label: '이번 달' }, { id: 'all', label: '전체' }];

/** 「순서」 칩 글자 = 현재 값(웹 검수5 r1) */
export const sortChipLabel = (s: FindSort): string => (s === 'soon' ? '마감 가까운 순' : '마감 먼 순');

/** 필터 페이지에서 기본값이 아닌 조건 수 — 찾기 필터 아이콘의 적용 수 배지(분류·마감 범위) */
export const activeFilterCount = (q: FindQuery): number => (q.chip !== 'all' ? 1 : 0) + (q.due && q.due !== 'all' ? 1 : 0);

const addDays = (ymd: string, n: number): string => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** 마감 범위 안인가 — 이번 주는 오늘이 속한 주의 일요일까지, 이번 달은 같은 달. 상시(마감 없음)는 범위를 고르면 빠진다 */
export function inDueRange(deadline: string | null, due: FindDue, today: string): boolean {
  if (due === 'all') return true;
  if (!deadline) return false;
  if (due === 'month') return deadline.slice(0, 7) === today.slice(0, 7);
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();   // 0=일
  return deadline <= addDays(today, dow === 0 ? 0 : 7 - dow);
}

/** 찾기 상태 ↔ 주소 쿼리(?c=&s=&q=) — 상세에서 뒤로 와도 같은 칩·순서·검색어. 기본값(전체·마감순·빈 검색)은 쿼리에 싣지 않는다 */
export function findQueryToSearch(q: FindQuery): string {
  const p = new URLSearchParams();
  if (q.chip !== 'all') p.set('c', q.chip);
  if (q.sort !== 'soon') p.set('s', q.sort);
  if (q.text) p.set('q', q.text);
  const s = p.toString();
  return s ? `?${s}` : '';
}
export function findQueryFromSearch(search: string): Partial<FindQuery> {
  const p = new URLSearchParams(search);
  const out: Partial<FindQuery> = {};
  const c = p.get('c'), s = p.get('s'), t = p.get('q');
  if (c === 'all' || c === 'contest' || c === 'support' || c === 'activity') out.chip = c;
  if (s === 'soon' || s === 'late') out.sort = s;
  if (t) out.text = t;
  return out;
}

/** 상세에서 뒤로 올 때 되살릴 상태 — 검색어·칩·순서·불러온 개수·스크롤 위치를 한 묶음으로(sessionStorage 값) */
export function serializeFind(s: FindQuery & { shown: number }, y: number): string {
  return JSON.stringify({ text: s.text, chip: s.chip, sort: s.sort, due: s.due ?? 'all', shown: s.shown, y });
}
export function parseFind(raw: string | null): { state: FindQuery & { shown: number }; y: number | null } | null {
  if (!raw) return null;
  let s: Record<string, unknown> | null;
  try { s = JSON.parse(raw); } catch { return null; }
  if (!s || typeof s !== 'object') return null;
  const chip: FindChip = s.chip === 'contest' || s.chip === 'support' || s.chip === 'activity' ? s.chip : 'all';
  const sort: FindSort = s.sort === 'late' ? 'late' : 'soon';
  const due: FindDue = s.due === 'week' || s.due === 'month' ? s.due : 'all';
  const shown = typeof s.shown === 'number' ? Math.max(FIND_PAGE, Math.min(s.shown, 5000)) : FIND_PAGE;
  return { state: { text: typeof s.text === 'string' ? s.text : '', chip, sort, due, shown }, y: typeof s.y === 'number' ? s.y : null };
}

/** 한 번에 그리는 행 수 — 서버가 먼저 그리는 앞부분과 스크롤로 이어 붙이는 단위가 같다 */
export const FIND_PAGE = 30;
/** 스크롤로 저절로 이어 붙이는 행 수 한계 — 그 뒤는 「더 보기」 버튼 */
export const FIND_AUTO = 90;
/** 순서 토글의 현재 상태 한 줄 — 앞의 것은 core(saved.order)와 같은 글자. 「최신순」은 데이터에 등록일이 없어(실측 0/4,047) 마감 먼 순으로 대신한다 */
export const FIND_SORT_LINE: Readonly<Record<FindSort, string>> = { soon: SCREEN_COPY.saved.order!, late: '마감이 먼 순서예요' };

const squash =(s: string): string => s.replace(/\s+/g, '').toLowerCase();

/** 열린 공고만(오늘 이전 마감 제외) → 칩 → 검색 → 순서. 상시(마감 없음)는 어느 순서든 맨 뒤 */
export function findRows<T extends Pick<Listing, 'name' | 'organizer' | 'category' | 'deadline'>>(rows: readonly T[], q: FindQuery, today: string): T[] {
  const key = squash(q.text);
  const out = rows.filter((l) => (!l.deadline || l.deadline >= today)
    && (q.chip === 'all' || chipOfListing(l) === q.chip)
    && inDueRange(l.deadline, q.due ?? 'all', today)
    && (!key || squash(`${l.name} ${l.organizer ?? ''}`).includes(key)));
  const dir = q.sort === 'soon' ? 1 : -1;
  // 기본(마감 가까운 순)은 오늘 마감(D-day)을 맨 뒤로 — 첫 화면이 전부 오늘 마감인 길 0(웹 검수5 r1). 상시는 그 앞
  const rank = (d: string | null): number => (!d ? 1 : q.sort === 'soon' && d === today ? 2 : 0);
  return out.map((l, i) => ({ l, i })).sort((a, b) => {
    const ra = rank(a.l.deadline), rb = rank(b.l.deadline);
    if (ra !== rb) return ra - rb;
    if (ra !== 0) return a.i - b.i;
    return a.l.deadline === b.l.deadline ? a.i - b.i : a.l.deadline! < b.l.deadline! ? -dir : dir;
  }).map((x) => x.l);
}

const TEAM_JOIN = /팀|\d\s*인\s*(?:이내|이하)|teams?\b|members/i;
/** 근로자·고용 인원 문장의 「5인 이상」은 참가 팀 크기가 아니다 */
const HEADCOUNT = /근로자|고용|직원|임직원|종업원/;
/** 팀으로 내는 대회 — 공모전·해커톤의 TEAM 조항 원문에 팀 참가 문장이 있을 때만(「팀원 찾기」가 의미 있는 곳) */
export function isTeamContest(l: Pick<Listing, 'category' | 'clauses'>): boolean {
  if (l.category !== '공모전' && l.category !== '해커톤') return false;
  return l.clauses.some((c) => c.kind === 'TEAM' && TEAM_JOIN.test(c.quote) && !HEADCOUNT.test(c.quote));
}
