// SPEC §70 — 부문(회차·지역)마다 마감이 다른 공고. 아직 안 지난 가장 이른 마감을 그 공고의 마감으로 쓴다. 순수.
import type { PublicListing } from './listing.ts';
import { deadlineTimeOf, isOpen } from './freshness.ts';
import { formatDate } from './format.ts';

export interface DeadlineTrack { label: string; deadline: string; time?: string | null }

const open = (t: DeadlineTrack, today: string, hm?: string) => isOpen({ deadline: t.deadline, deadlineTime: t.time, rolling: false }, today, hm);
/** 이른 차례로 늘어놓은 부문 가운데 지금 보일 하나 — 다 지났으면 마지막 부문 */
export const currentTrack = (tracks: readonly DeadlineTrack[], today: string, hm?: string): DeadlineTrack => tracks.find((t) => open(t, today, hm)) ?? tracks[tracks.length - 1]!;
/** 캘린더에 담을 부문 — 안 지난 것 모두(다 지났으면 마지막 하나) */
export const tracksLeft = (tracks: readonly DeadlineTrack[], today: string, hm?: string): DeadlineTrack[] => {
  const left = tracks.filter((t) => open(t, today, hm));
  return left.length ? left : tracks.slice(-1);
};

type Dated = Pick<PublicListing, 'deadline' | 'deadlineTime' | 'track' | 'tracks'>;
export function withTrack<T extends Dated>(l: T, tracks: readonly DeadlineTrack[] | undefined, today: string, hm?: string): T {
  if (!tracks?.length) return l;
  const t = currentTrack(tracks, today, hm);
  return { ...l, deadline: t.deadline, deadlineTime: t.time ?? null, track: t.label, tracks };
}

/** 마감 글자 앞에 붙는 부문 이름 */
export const trackPrefix = (l: { track?: string }): string => (l.track ? `${l.track} ` : '');

/** 화면을 만든 뒤 날이 지나면 DAY_SCRIPT가 다음 부문으로 바꿀 재료 — [마감일, 시각, 보일 글자] */
export function trackData(l: Dated, today: string, named: boolean): string | undefined {
  if (!l.tracks) return undefined;
  return JSON.stringify(l.tracks.map((t) => {
    const time = deadlineTimeOf(t.time);
    return [t.deadline, time ?? '', `${named ? `${t.label} ` : ''}${formatDate(t.deadline, today)}${time && !named ? ` ${time}` : ''}`]; // 상세(named)는 시각을 따로 묶어 「23:」과 「59」가 갈라지지 않게 한다
  }));
}

/** 추천 재료(pool.json) 18번째 칸 — 부문별 [마감일, 시각] */
export const POOL_TRACKS_AT = 17;
export function attachTracks(rows: readonly unknown[][], tracks: ReadonlyMap<string, readonly DeadlineTrack[]>): unknown[][] {
  return rows.map((r) => {
    const t = tracks.get(String(r[0]));
    if (!t) return r;
    const out = [...r];
    while (out.length < POOL_TRACKS_AT) out.push(null);
    out[POOL_TRACKS_AT] = t.map((x) => [x.deadline, x.time ?? null]);
    return out;
  });
}
/** 화면이 추천 재료를 풀 때 지금 마감으로 고친다 */
export function rollRows<T extends { deadline: string | null; deadlineTime?: string | null }>(pool: T[], rows: readonly unknown[][], today: string, hm: string): T[] {
  return pool.map((l, i) => {
    const raw = rows[i]?.[POOL_TRACKS_AT];
    if (!Array.isArray(raw) || !raw.length) return l;
    const t = currentTrack(raw.map((x: [string, string | null]) => ({ label: '', deadline: x[0], time: x[1] })), today, hm);
    return { ...l, deadline: t.deadline, deadlineTime: t.time ?? null };
  });
}
