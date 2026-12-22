import { linkedRows } from '@gonggokok/core/preview';
export { linkedRows, type LinkedRow } from '@gonggokok/core/preview';
export const recoverSaved = linkedRows(fullCatalog);
export async function fullCatalog() {
  const response=await fetch('/app-data/catalog.json',{signal:AbortSignal.timeout?.(5000)});
  if (!response.ok) throw Error('공고 목록 오류');
  return response.json();
}
export { listingPreview, savedComparison, openTeamCounts } from '@gonggokok/core/preview';
// U5·U6 저장한 대회 — 로그인 없이 이 기기 localStorage 한 키(gk_saved)에 slug 목록.
import type { Listing } from '@gonggokok/core';

export const SAVED_KEY = 'gk_saved';

/** 저장된 문자열 → slug 목록. 망가진 값·문자열이 아닌 항목·중복은 버린다 */
export function parseSaved(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];
  } catch { return []; }
}

export const toggleSaved = (list: readonly string[], slug: string): string[] => (list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]);

/** 저장 목록 → 열린 공고(pool)에서 찾은 것만, 마감 가까운 순(상시는 맨 뒤). 마감되어 pool에서 빠진 것은 보이지 않는다 */
export function savedRows<T extends Pick<Listing, 'slug' | 'deadline'>>(slugs: readonly string[], pool: readonly T[]): T[] {
  const by = new Map(pool.map((l) => [l.slug, l]));
  return slugs.map((s, i) => ({ l: by.get(s), i })).filter((x): x is { l: T; i: number } => !!x.l)
    .sort((a, b) => (a.l.deadline ?? '9999-12-31') < (b.l.deadline ?? '9999-12-31') ? -1 : (a.l.deadline ?? '9999-12-31') > (b.l.deadline ?? '9999-12-31') ? 1 : a.i - b.i)
    .map((x) => x.l);
}

export { bookmarks, progressList } from '@gonggokok/core/bookmarks';
