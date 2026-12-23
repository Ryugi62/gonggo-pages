// SPEC §72 — 3일 안에 마감하는 것(오늘, 내일, 모레)을 한 줄로 접는다. 첫 화면과 찾기, 분야 묶음이 같은 규칙을 쓴다. 순수.
import type { FindQuery } from '@gonggokok/core';

type Row = { deadline: string | null };
export const SOON_CHIP = '3일 안 마감';
export const soonLine = (n: number): string => `3일 안에 마감하는 ${n.toLocaleString('ko-KR')}건`;
export const isSoon = (l: Row, today: string): boolean => !!l.deadline && (Date.parse(`${l.deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000 <= 2;
const byDue = (a: Row, b: Row) => (a.deadline! < b.deadline! ? -1 : a.deadline! > b.deadline! ? 1 : 0);
/** soon = 접는 것(마감 차례), rest = 보이는 것. 나머지가 min보다 적으면 접지 않는다 */
export function foldRows<T extends Row>(rows: readonly T[], today: string, min = 1): { soon: T[]; rest: T[] } {
  const soon = rows.filter((l) => isSoon(l, today)), rest = rows.filter((l) => !isSoon(l, today));
  return rest.length < min ? { soon: [], rest: [...rows] } : { soon: soon.sort(byDue), rest };
}
/** 아무것도 안 고른 첫 모습과 분류 알약을 고른 때만 접는다 */
export const canFold = (q: FindQuery): boolean => !q.text.trim() && q.sort === 'soon' && (q.due ?? 'all') === 'all' && !q.topic && !q.audience;
