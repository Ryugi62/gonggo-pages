// SPEC §89 — 목록 둘째 줄의 누가와 같은 이름 줄 등록일(12/26 디자이너 정한모양-같은이름줄). 분류 목록·찾기·독립 앱이 core whoLine 하나를 쓴다.
import { postedText, rowsNeedingPosted, sameNameKey, whoLine } from '@gonggokok/core';
import { cleanTitle } from './findFlow.ts';

export interface WhoSource { name: string; organizer: string | null; constraints?: { region?: string | null } | null; agency?: string | null }
/** 목록에 보일 누가(16자에서 자름) — 없으면 null */
export const whoOfRow = (l: WhoSource, agency?: string | null): string | null =>
  whoLine({ name: l.name, organizer: l.organizer, agency: agency ?? l.agency ?? null, region: l.constraints?.region ?? null });

/** 같은 이름(띄어쓰기 뺀 정리 이름) 줄들 가운데 둘째 줄까지 같은 줄 → slug별 「12월 3일 올림」 */
export function postedTags<T extends { slug: string; name: string }>(items: readonly T[], lineOf: (l: T) => string, postedOf: (slug: string) => string | null | undefined): Map<string, string> {
  const rows = items.map((l) => ({ key: sameNameKey(cleanTitle(l.name)), line: lineOf(l), posted: postedOf(l.slug) ?? null }));
  return new Map([...rowsNeedingPosted(rows)].map((i) => [items[i]!.slug, postedText(rows[i]!.posted)!]));
}
