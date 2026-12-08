// 맞는 대회 카드 넘김·메타 줄 — 순수 판정(DOM·fetch를 모른다). 12/07 웹 검수 막힘 2·감점 4.
import { titleName, titleNameFull } from '@gonggokok/core';
import { formatDate, dDayLabel, dDay } from '../domain/format.ts';

/** ←/→/Home/End로 옮길 카드 번호. 끝에서 멈추고, 다른 키는 null(아무 일 없음). */
export function stepPick(i: number, key: string, n: number): number | null {
  if (n < 1) return null;
  const last = n - 1;
  if (key === 'ArrowRight') return Math.min(i + 1, last);
  if (key === 'ArrowLeft') return Math.max(i - 1, 0);
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return null;
}

/** 구독 화면 「다른 대회 먼저 볼게요」 — 방금 잠긴 카드(1부터 p)의 다음 카드. 0부터 센 번호를 돌려주고, 마지막이면 첫 카드(0). 모르면 0 */
export function nextPickStart(after: number, n: number): number {
  if (n < 1 || !Number.isFinite(after) || after < 1) return 0;
  return after >= n ? 0 : after;
}

/** 구독 화면 「다른 대회 먼저 볼게요」 도착 — 방금 잠긴 카드(p=after, 1부터)와 무료를 쓴 대회(opened)를 빼고 그 뒤로 도는 첫 카드. 남는 카드가 없으면 nextPickStart */
export function nextUnusedPick(after: number, slugs: readonly string[], opened: readonly string[]): number {
  const n = slugs.length;
  const base = nextPickStart(after, n);
  if (n < 1 || !Number.isFinite(after) || after < 1) return base;
  for (let k = 0; k < n; k++) {
    const i = (base + k) % n;
    if (i === after - 1 || opened.includes(slugs[i]!)) continue;
    return i;
  }
  return base;
}

/** 준비 화면 「이전으로」 — 같은 사이트 앞 기록이 있으면 기록 되감기(상세·맞는 대회·찾기 어디서 왔든 온 곳으로), 구독 결정에서 왔으면 기록을 바꿔 이동(고리 0), 앞 기록이 없을 때만 링크(맞는 대회·질문). referrerPath = 같은 출처일 때 경로, 아니면 '' */
export function prepBackAction(referrerPath: string, historyLength: number): 'back' | 'replace' | 'link' {
  if (!referrerPath || historyLength <= 1) return 'link';
  return /^\/start\/(?:frame|subscribe)\//.test(referrerPath) ? 'replace' : 'back';
}

/** 화면 안 뒤로 줄 글자 — 어느 화면이나 한 글자(웹 10회차 r1: 「이전으로」·「질문으로」·「내 정보로」가 섞였다). 실제 도착지는 주소가 맡는다 */
export const BACK_LABEL = '이전으로';

/** 뒤로 줄 글자 — 도착지가 달라도 글자는 한 가지(BACK_LABEL) */
export function prepBackLabel(_action: 'back' | 'replace' | 'link', _answered: boolean): string {
  return BACK_LABEL;
}

/** 제목 이름 자리 상한 — 한 이름 18자 + 「…」 뒤에 상태 말이 이어 붙어 두 줄 안에 남는다(세 문 같은 규칙, 웹 16회차 r1·미니앱 30f05bb) */
export const TITLE_NAME_LIMIT = 18;
/** 준비 화면 제목 이름 — 18자 넘으면 줄이고 전체 이름은 제목 아래 한 줄(full) */
export function prepTitleShown(name: string): { name: string; full: string | null } {
  // 20회차 r1: 이름은 제목 한 곳에 전체로 — 잘린 제목 + 전체 이름 줄 + 정보 줄로 세 번 나오던 것을 없앴다(전체 이름 줄 0)
  return { name: titleNameFull(name), full: null };
}

/** 준비 화면 제목 — 이름 줄(core titleName, 24자 상한)과 상태 줄(「초안이에요」·「준비 틀이에요」)을 나눠 상태가 말줄임에 잘리지 않게 */
export function prepTitleParts(name: string, template: string): { name: string; status: string; full: string | null } {
  const short = titleName(name);
  const full = titleNameFull(name);
  // 이름 줄이 말줄임으로 잘렸으면 전체 이름은 아래 보조 줄로(웹 11회차 r1: 잘린 이름) — CSS로 다시 자르지 않는다
  return { name: short, status: template.replace('{name}', '').replace(/\s+/g, ' ').trim(), full: full !== short ? full : null };
}

/** 준비 화면 「이전으로」 도착지 — 온 기록이 있으면 맞는 대회(기록 되감기가 우선), 링크로 바로 들어왔으면 그 대회 상세·없으면 (답이 있으면 맞는 대회, 없으면) 첫 화면 */
export function prepBackHref(o: { act: 'back' | 'replace' | 'link'; slug: string; answered: boolean; picksHref: string }): string {
  if (o.act !== 'link') return o.picksHref;
  if (o.slug) return `/g/${o.slug}/`;
  return o.answered ? o.picksHref : '/';
}

/** 추천 위 조건 줄 — 질문 3개로 고른 것(상황·분야·목표)만. 묻지 않은 시간·방식은 싣지 않는다(12/07 r1·r2) */
export function conditionLine(c: { status: string; field: string; goals: readonly string[] }): string {
  return [c.status, c.field === '무관' ? '전공 상관없음' : c.field, c.goals.join('·')].filter(Boolean).join(' · ');
}

/** 카드 아래 한 줄 — 마감일 · 주최. 마감이 없으면 주최만(배지 「상시」·맞는 이유가 이미 말한다 — 「상시」 세 번 0) */
export function cardMeta(l: { deadline: string | null; organizer?: string | null }, today?: string): string {
  return [l.deadline ? `${formatDate(l.deadline, today)} 마감` : null, l.organizer].filter(Boolean).join(' · ');
}

/** 준비 화면 머리의 「대회 정보 한 줄」(세 문 공통 결정 B) — D-day · 마감 · 자격 요약. 마감이 없으면 「상시 모집」. 누르면 상세 */
export function prepInfoLine(l: { deadline: string | null; tags: readonly string[] }, today: string): string {
  if (!l.deadline) return ['상시 모집', ...(l.tags.length ? [l.tags.join(' · ')] : [])].join(' · ');
  const n = dDayLabel(l.deadline, today);
  return [n === '마감' ? null : n, `${formatDate(l.deadline, today)} 마감`, l.tags.length ? l.tags.join(' · ') : null].filter(Boolean).join(' · ');
}

/** 정보 줄 D-n 색 — 찾기·맞는 대회 배지와 같은 규칙: 오늘 이하 빨강(soon) · 1~3일 주황(warn) · 그 밖은 색 없음 */
export function prepInfoTone(deadline: string | null, today: string): 'soon' | 'warn' | null {
  if (!deadline) return null;
  const n = dDay(deadline, today);
  return n <= 0 ? 'soon' : n <= 3 ? 'warn' : null;
}

/** 대회 정보 줄의 자격 요약 칸 — 분류 · 학생 한정 · 나이 · 지역(원문에서 읽은 제약만). 모르면 분류만 */
export function prepTagsOf(l: { category: string; constraints: { minAge: number | null; maxAge: number | null; studentOnly: boolean; region: string | null } }): string[] {
  const c = l.constraints;
  const age = c.minAge !== null && c.maxAge !== null ? `만 ${c.minAge}~${c.maxAge}세` : c.maxAge !== null ? `만 ${c.maxAge}세 이하` : c.minAge !== null ? `만 ${c.minAge}세 이상` : null;
  return [l.category, c.studentOnly ? '학생' : null, age, c.region].filter((x): x is string => !!x);
}

/** (옛) 카드 메타 줄(분야 · 상금 · 주최) — 맞는 이유가 이미 상금이면 같은 말을 두 번 하지 않게 상금을 뺀다. */
export function metaLine(l: { category?: string | null; prize?: string | null; organizer?: string | null }, why: string | null): string {
  const prizeIsWhy = !!why && why.startsWith('상금 최고');
  return [l.category, prizeIsWhy ? null : l.prize, l.organizer].filter(Boolean).join(' · ');
}
