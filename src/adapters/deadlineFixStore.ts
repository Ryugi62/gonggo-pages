import type { DeadlineTrack } from '../domain/tracks.ts';
import { existsSync, readFileSync } from 'node:fs';
import type { DeadlineFix } from '../application/deadlineFix.ts';

/** data/deadline-fix.jsonl → url → 확인한 마감(없으면 빈 맵, 같은 주소는 나중 줄) */
export function readDeadlineFixes(path: string): Map<string, DeadlineFix> {
  const m = new Map<string, DeadlineFix>();
  if (existsSync(path)) for (const l of readFileSync(path, 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l) as DeadlineFix; m.set(r.url, r); }
  return m;
}

export const TRACKS_PATH = 'data/deadline-tracks.jsonl';
const order = (t: DeadlineTrack) => `${t.deadline} ${t.time ?? '24:00'}`;
/** data/deadline-tracks.jsonl → 공고 원문 주소 → 부문별 마감(이른 차례, SPEC §70) */
export function readDeadlineTracks(path = TRACKS_PATH): Map<string, DeadlineTrack[]> {
  const m = new Map<string, DeadlineTrack[]>();
  if (existsSync(path)) for (const l of readFileSync(path, 'utf8').split('\n')) if (l.trim()) {
    const r = JSON.parse(l) as { url: string; tracks: DeadlineTrack[] };
    m.set(r.url, [...r.tracks].sort((a, b) => order(a).localeCompare(order(b))));
  }
  return m;
}
