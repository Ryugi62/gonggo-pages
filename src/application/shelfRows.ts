// 첫 화면 자료의 주제 칸(SPEC §110) — [주제 번호, 자격 글(추천 자료의 인용과 같으면 null), 큰 칸에 올릴 수 있으면 1]. 순수.
import { SHELF_TOPICS, cleanWho, type ShelfTopic } from '@gonggokok/core';
export { SHELF_TOPICS, SHELF_COLOR, SHELF_CLOSED, isShelfTopic, shelfOrder, leadRows, leftText, dayText, leftDays, type ShelfTopic } from '@gonggokok/core';
export const POOL_SHELF_AT = 21;
export const SHELF_WHO_MAX = 90;
export interface ShelfCell { t: number; who: string | null; lead: boolean }
export function attachShelf(rows: readonly unknown[][], cells: ReadonlyMap<string, ShelfCell>): unknown[][] {
  return rows.map((r) => { const c = cells.get(String(r[0])); if (!c) return r; const out = [...r]; while (out.length < POOL_SHELF_AT) out.push(null); out[POOL_SHELF_AT] = [c.t, c.who, c.lead ? 1 : 0]; return out; });
}
export interface Shelved { shelf: ShelfTopic; who: string; lead: boolean }
/** 자료 줄 → 주제, 자격 글, 큰 칸 여부. 칸이 없으면(옛 자료) 그 밖 */
export function withShelf<T extends { slug: string; eligibilityQuote: string | null }>(list: readonly T[], raw: readonly unknown[][]): (T & Shelved)[] {
  const m = new Map(raw.map((r) => [String(r[0]), r[POOL_SHELF_AT] as [number, string | null, number] | undefined]));
  return list.map((l) => { const c = m.get(l.slug), own = cleanWho(l.eligibilityQuote ?? ''); return { ...l, shelf: SHELF_TOPICS[c?.[0] ?? 7]!, who: c?.[1] ?? (own.length > SHELF_WHO_MAX ? `${own.slice(0, SHELF_WHO_MAX)}…` : own), lead: c?.[2] === 1 }; });
}
/** 첫 화면 주소 — /?t=주제 */
export const topicHref = (t: string): string => `/?t=${encodeURIComponent(t)}`;
