// SPEC §116 — data/criteria-lines.json: 원문 주소 → 나눈 줄. 인용이 그때와 같을 때만 쓴다(인용이 바뀌면 옛 줄을 보이지 않게).
import { existsSync, readFileSync } from 'node:fs';

export const CRITERIA_LINES_PATH = 'data/criteria-lines.json';
export type CriteriaLines = Record<string, { q: string; lines: string[] }>;
export const readCriteriaLines = (path = CRITERIA_LINES_PATH): CriteriaLines => (existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as CriteriaLines) : {});

let file: CriteriaLines | null = null;
export function withCriteriaLines<K extends { criteriaQuote?: string | null; source?: string } | undefined>(kit: K, table: CriteriaLines = (file ??= readCriteriaLines())): K {
  const hit = kit?.source ? table[kit.source] : undefined;
  return hit && hit.q === kit!.criteriaQuote ? { ...kit!, criteriaLines: hit.lines } : kit;
}
