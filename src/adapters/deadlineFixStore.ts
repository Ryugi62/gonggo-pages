import { existsSync, readFileSync } from 'node:fs';
import type { DeadlineFix } from '../application/deadlineFix.ts';

/** data/deadline-fix.jsonl → url → 확인한 마감(없으면 빈 맵, 같은 주소는 나중 줄) */
export function readDeadlineFixes(path: string): Map<string, DeadlineFix> {
  const m = new Map<string, DeadlineFix>();
  if (existsSync(path)) for (const l of readFileSync(path, 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l) as DeadlineFix; m.set(r.url, r); }
  return m;
}
