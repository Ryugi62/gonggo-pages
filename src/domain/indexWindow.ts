export const FIRST_ROWS = 30;
export function nextLimit(limit: number, cause: 'scroll' | 'button') {
  if (cause === 'button') return limit + 100;
  return limit < 90 ? Math.min(90, limit + FIRST_ROWS) : limit;
}
export function splitIndex<T>(rows: T[], urgent: (row: T) => boolean, fold: boolean) {
  const soon: T[] = [], main: T[] = [];
  if (fold) for (const row of rows) (urgent(row) ? soon : main).push(row);
  return main.length >= 5 ? { soon, main } : { soon: [] as T[], main: rows };
}

import type { PublicListing } from './listing.ts';
/** 대학생 단추와 필터에만 묶음의 대표 주소를 쓴다. 원본과 전체 링크는 그대로 둔다. */
export function categoryFilterRows(rows: PublicListing[], representatives: ReadonlySet<string>): PublicListing[] {
  return rows.map(l => l.category === '공모전' && l.tags.includes('대학생') && !representatives.has(l.slug)
    ? { ...l, tags: l.tags.filter(tag => tag !== '대학생') } : l);
}
