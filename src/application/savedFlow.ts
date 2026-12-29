import { linkedRows } from '@gonggokok/core/preview';
import { withTrack, type DeadlineTrack } from '../domain/tracks.ts';
export { linkedRows, type LinkedRow } from '@gonggokok/core/preview';
const getJson = async (path: string) => {
  const response=await fetch(path,{signal:AbortSignal.timeout?.(5000)});
  if (!response.ok) throw Error('공고 목록 오류');
  return response.json();
};
export const fullCatalog = () => getJson('/app-data/catalog.json');
type TrackMap = ReadonlyMap<string, DeadlineTrack[]>;
const decodeTracks = (raw: unknown): TrackMap => new Map(Object.entries(raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}).flatMap(([slug, v]) =>
  Array.isArray(v) && v.length ? [[slug, v.map(([deadline, time, label]: [string, string | null, string]) => ({ deadline, time, label }))] as const] : []));
const kst = (now: Date) => { const t = new Date(now.getTime()+9*3600000).toISOString(); return { today: t.slice(0,10), hm: t.slice(11,16) }; };
/** §70 #1186 — 추천 자료에 없는 부문 공고도 저장 목록이 지금 부문으로 보인다. 목록 자료의 마감을 먼저 지금 부문으로 굴려 첫 부문이 지나도 빠지지 않게 하고, 고른 줄에 부문을 다시 붙인다. 부문 자료를 못 읽으면 부문 없이 그대로 */
export function trackedRecover(loadCatalog: () => Promise<unknown>, loadTracks: () => Promise<unknown>) {
  let tracks: TrackMap = new Map(), at = new Date();   // at: 목록을 굴릴 때(자료는 1분 동안 다시 읽지 않는다)
  const base = linkedRows(async () => {
    const [rows, raw] = await Promise.all([loadCatalog(), loadTracks().catch(() => null)]);
    tracks = decodeTracks(raw);
    if (!Array.isArray(rows)) return rows;
    const { today, hm } = kst(at);
    return rows.map((r) => (r && typeof r === 'object' && tracks.has((r as { slug: string }).slug) ? withTrack(r as { deadline: string | null }, tracks.get((r as { slug: string }).slug), today, hm) : r));
  });
  return async (keys: readonly string[], pool: readonly { slug: string }[], now = new Date()) => {
    at = now;
    const rows = await base(keys, pool, now);
    const { today, hm } = kst(now);
    return rows.map((r) => withTrack(r, tracks.get(r.slug), today, hm));
  };
}
export const recoverSaved = trackedRecover(fullCatalog, () => getJson('/app-data/tracks.json'));
export { listingPreview, savedComparison, openTeamCounts } from '@gonggokok/core/preview';
// U5·U6 저장한 대회 — 로그인 없이 이 기기 localStorage 한 키(gk_saved)에 slug 목록.
import type { Listing } from '@gonggokok/core';

export const SAVED_KEY = 'gk_saved';

/** 저장된 문자열 → slug 목록. 망가진 값·문자열이 아닌 항목·중복은 버린다 */
export function parseSaved(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];
  } catch { return []; }
}

export const toggleSaved = (list: readonly string[], slug: string): string[] => (list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]);

/** 저장 해제와 되돌리기(내 공고) — 되돌리면 원래 순서의 그 자리로. 그사이 다른 화면에서 바뀐 저장은 건드리지 않는다 */
export const dropSaved = (list: readonly string[], slug: string): { rest: string[]; at: number } => ({ rest: list.filter((s) => s !== slug), at: list.indexOf(slug) });
export const putBackSaved = (list: readonly string[], slug: string, at: number): string[] => (list.includes(slug) ? [...list] : [...list.slice(0, Math.max(0, at)), slug, ...list.slice(Math.max(0, at))]);

/** 저장 목록 → 열린 공고(pool)에서 찾은 것만, 마감 가까운 순(상시는 맨 뒤). 마감되어 pool에서 빠진 것은 보이지 않는다 */
export function savedRows<T extends Pick<Listing, 'slug' | 'deadline'>>(slugs: readonly string[], pool: readonly T[]): T[] {
  const by = new Map(pool.map((l) => [l.slug, l]));
  return slugs.map((s, i) => ({ l: by.get(s), i })).filter((x): x is { l: T; i: number } => !!x.l)
    .sort((a, b) => (a.l.deadline ?? '9999-12-31') < (b.l.deadline ?? '9999-12-31') ? -1 : (a.l.deadline ?? '9999-12-31') > (b.l.deadline ?? '9999-12-31') ? 1 : a.i - b.i)
    .map((x) => x.l);
}

export { bookmarks, progressList } from '@gonggokok/core/bookmarks';
