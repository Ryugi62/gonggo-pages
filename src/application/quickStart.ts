// SPEC §52 빈칸 5 — 「문과·상경」 빠른 조건. 판단은 core(liberalArtsConditions·recommend{liberalArts}), 여기는 주소 → 조건 해석만.
import { LIBERAL_ARTS, FREE_LIMITS, liberalArtsConditions, recommend, type Conditions, type Listing, type Recommendation } from '@gonggokok/core';

export const LIBERAL_QUICK_HREF = '/start/picks/?mode=liberal';
export interface QuickStart { label: string; conditions: Conditions }

export function quickFromSearch(search: string): QuickStart | null {
  return new URLSearchParams(search).get('mode') === 'liberal' ? { label: LIBERAL_ARTS.label, conditions: liberalArtsConditions() } : null;
}

export const recommendQuick = (pool: Listing[], q: QuickStart, today: string, n: number = FREE_LIMITS.picks): Recommendation[] =>
  recommend(pool, q.conditions, today, n, { liberalArts: true });

/** 추천 화면 조건 줄 — 고르지 않은 기본값을 답처럼 늘어놓지 않고, 「상경」을 두 번 쓰지 않는다 */
export const quickLine = (q: QuickStart): string => `${q.label} 기본 조건이에요`;

/** 행 보조 문장 — core가 기업·공공기관을 먼저 세우므로(c99afea) core 문안과 같게 */
export const LIBERAL_SUB_SHOWN = '기업·공공기관이 여는 기획·마케팅·아이디어 공모부터 볼게요';

/** 자격 인용 끝에 붙은 다음 절 꼬리(● 공모 분야 …)를 잘라 낸다 — 첫 글자가 머리표인 짧은 글은 그대로 */
export const tidyQuote = (q: string): string => {
  q = q.replace(/^(?:참가|응모|지원|신청|모집)?\s*(?:자격|대상)(?:\s*및\s*인원)?\s*[-:：]\s*/, '');   // 「참가 자격 -」 같은 머리말은 줄 자리를 아껴 뺀다
  const i = q.search(/\s[●○■□▶▷◆◇]\s/);
  return i > 8 ? q.slice(0, i).trim() : q;
};

const SNIP = 46;
/** 추천 카드 자격 줄 — 길면 「누구나·제한 없음」 같은 판정 낱말이 남게 그 뒤에서 자른다(앞에서부터 자르면 「자격 맞아요」 근거가 사라진다) */
export function eligibilitySnippet(q: string): string {
  if (q.length <= SNIP) return q;
  const m = /누구나|제한\s*없(?:이|음|다)?/.exec(q);
  if (m) {
    const end = m.index + m[0].length;
    const start = Math.max(0, end - (SNIP - 2));
    return start > 0 ? `…${q.slice(start, end)}` : q.slice(0, end);
  }
  return `${q.slice(0, SNIP - 3)}…`;
}

/** 틀 화면의 「추천으로」 — 출발 정보(빠른 조건·몇 번째 카드)를 잃지 않는다 */
export function picksHrefFor(search: string, pickN: string | null): string {
  const q = new URLSearchParams(search);
  const base = q.get('m') === 'liberal' ? '/start/picks/?mode=liberal' : '/start/picks/';
  return pickN && /^\d$/.test(pickN) ? `${base}#pick-${pickN}` : base;
}
