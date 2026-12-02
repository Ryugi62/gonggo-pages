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
  const i = q.search(/\s[●○■□▶▷◆◇]\s/);
  return i > 8 ? q.slice(0, i).trim() : q;
};
