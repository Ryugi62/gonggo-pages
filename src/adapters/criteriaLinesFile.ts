// SPEC §116, §122 — data/criteria-lines.json: 원문 주소 → 나눈 줄(q는 그때의 인용, full은 끝까지 이은 인용). 인용이 그때와 같을 때만 쓴다(인용이 바뀌면 옛 줄을 보이지 않게).
import { existsSync, readFileSync } from 'node:fs';

export const CRITERIA_LINES_PATH = 'data/criteria-lines.json';
export type CriteriaLines = Record<string, { q: string; full?: string; lines: string[] }>;
export const readCriteriaLines = (path = CRITERIA_LINES_PATH): CriteriaLines => (existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as CriteriaLines) : {});

let file: CriteriaLines | null = null;
export function withCriteriaLines<K extends { criteriaQuote?: string | null; source?: string; from?: { criteriaQuote?: string } } | undefined>(kit: K, table: CriteriaLines = (file ??= readCriteriaLines())): K {
  const hit = kit?.source ? table[kit.source] : undefined;
  if (!hit || hit.q !== kit!.criteriaQuote) return kit;
  if (!hit.full) return { ...kit!, criteriaLines: hit.lines };
  const { criteriaQuote: _, ...from } = kit!.from ?? {}; // 이은 글은 source 원문에서 자른 것이라 출처도 source다(§124)
  return { ...kit!, ...(kit!.from ? { from } : {}), criteriaQuote: hit.full, criteriaLines: hit.lines };
}
