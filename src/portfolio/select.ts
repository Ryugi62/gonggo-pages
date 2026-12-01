import { PORTFOLIO, type Track } from './content.ts';

/** SPEC §42 AC-183 — 해시가 그 트랙 예시 id면 그 id, 아니면 첫 예시 id. 순수 */
export function selectedExampleId(track: Track, hash: string): string {
  const ids = PORTFOLIO[track].examples.map((e) => e.id);
  const want = hash.replace(/^#/, '');
  return ids.includes(want) ? want : ids[0];
}
