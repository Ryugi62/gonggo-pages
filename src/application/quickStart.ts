// SPEC §52 빈칸 5 — 「문과·상경」 빠른 조건. 판단은 core(liberalArtsConditions·recommend{liberalArts}), 여기는 주소 → 조건 해석만.
import { LIBERAL_ARTS, FREE_LIMITS, liberalArtsConditions, recommend, type Conditions, type Listing, type Recommendation } from '@gonggokok/core';

export const LIBERAL_QUICK_HREF = '/start/picks/?mode=liberal';
export interface QuickStart { label: string; conditions: Conditions }

export function quickFromSearch(search: string): QuickStart | null {
  return new URLSearchParams(search).get('mode') === 'liberal' ? { label: LIBERAL_ARTS.label, conditions: liberalArtsConditions() } : null;
}

export const recommendQuick = (pool: Listing[], q: QuickStart, today: string, n: number = FREE_LIMITS.picks): Recommendation[] =>
  recommend(pool, q.conditions, today, n, { liberalArts: true });
