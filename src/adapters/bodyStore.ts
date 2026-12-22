import { existsSync, readFileSync, writeFileSync } from 'node:fs';

/** data/body.jsonl — 원문에서 옮긴 공고 내용(SPEC §66). 줄이 없는 행(lines: [])은 「원문을 봤지만 옮길 글이 없음」 */
export interface BodyRow { url: string; lines: string[]; at: string }
export const BODY_PATH = 'data/body.jsonl';

export function readBodies(path = BODY_PATH): Map<string, BodyRow> {
  const m = new Map<string, BodyRow>();
  if (!existsSync(path)) return m;
  for (const l of readFileSync(path, 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l) as BodyRow; m.set(r.url, r); }
  return m;
}
export function writeBodies(rows: Iterable<BodyRow>, path = BODY_PATH): void {
  writeFileSync(path, [...rows].sort((a, b) => (a.url < b.url ? -1 : 1)).map((r) => JSON.stringify(r)).join('\n') + '\n');
}
