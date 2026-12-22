// §64 첫 화면 선반 — 저장소 글자(JSON) → core continueItems 입력, 행이 가는 주소. DOM·fetch를 모른다(브라우저 조립은 index.astro).
import { prioritized,type ProgressInput } from '@gonggokok/core/saved-progress';
import { parseUsage } from '@gonggokok/core';
import { draftHref } from './listingActions.ts';
import { parseSaved } from './savedFlow.ts';

/** 첫 화면이 상세 JSON을 가져오는 최대 수(준비하던 1 + 저장 7) — 저장이 많아도 첫 화면 요청은 이 이하 */
export const HOME_SHELF_FETCH_MAX = 8;
const SLUG = /^[A-Za-z0-9_-]{1,160}$/;

/** gk_saved(저장한 대회)·gk_usage(연 준비 틀) 글자 → 이어서 하기 입력. 깨진 값·slug 꼴 아닌 값은 버린다 */
export function continueInputOf(savedRaw: string | null, usageRaw: string | null): ProgressInput {
  let usage: unknown = null;
  try { usage = usageRaw ? JSON.parse(usageRaw) : null; } catch { usage = null; }
  const frames = parseUsage(usage, '').framesOpened;
  const last = frames.length ? frames[frames.length - 1]! : null;
  const saved=parseSaved(savedRaw).filter(s=>SLUG.test(s));
  return {
    frameSlug: last && SLUG.test(last) ? last : null,
    savedSlugs: saved.slice(0, HOME_SHELF_FETCH_MAX),
  };
}

export function prioritizeSaved(input:ProgressInput,all:readonly string[],progress:NonNullable<ProgressInput['progress']>){
  input.progress=progress;
  if(all.length>HOME_SHELF_FETCH_MAX){
    input.savedSlugs=prioritized(all.filter(slug=>SLUG.test(slug)),progress).slice(0,HOME_SHELF_FETCH_MAX);
  }
}

export const continueHrefOf = (it: { kind: 'frame' | 'saved' | 'draft' | 'idea'; row: { slug: string } }): string =>
  it.kind === 'draft' || it.kind === 'idea' ? draftHref(it.row.slug) : it.kind === 'frame' ? `/start/frame/?g=${encodeURIComponent(it.row.slug)}` : `/g/${encodeURIComponent(it.row.slug)}/`;

/** 공개 상세 JSON(열린 공고만 있다 — 404면 닫힌 대회) */
export const shelfDetailUrl = (slug: string): string => `/app-data/g/${encodeURIComponent(slug)}.json`;

/** 「저장한 대회 N건 모두 보기」의 N — 열린 것으로 확인된 저장 수 + 가져오지 않은(상한 밖) 저장 수. 닫힌(404) 저장은 세지 않는다 */
export const savedOpenCount = (savedTotal: number, fetched: number, aliveFetched: number): number => aliveFetched + Math.max(0, savedTotal - fetched);

/** 목록 행 비교 줄의 「대상」 — pool.json 행 끝(16번째 칸, 인덱스 15)에 태그를 덧붙인다. core decodePool은 앞 15칸만 읽어 호환 */
export const POOL_TARGET_AT = 15;
export function attachTargets<R extends unknown[]>(rows: readonly R[], tags: ReadonlyMap<string, readonly string[]>, facets?: ReadonlyMap<string, readonly string[]>): unknown[][] {
  return rows.map((r) => { const out = [...r] as unknown[]; while (out.length < POOL_TARGET_AT) out.push(null); out[POOL_TARGET_AT] = [...(tags.get(String(r[0])) ?? [])]; const f = facets?.get(String(r[0])); if (f && f.join() !== (out[POOL_TARGET_AT] as string[]).join()) out[POOL_TARGET_AT + 1] = [...f]; return out; });
}
/** 거르기에만 쓰는 대상(17번째 칸) — 보이는 대상과 같으면 싣지 않는다 */
export const facetsOf = (rows: readonly unknown[][]): Map<string, string[]> => new Map(rows.flatMap((r) => (Array.isArray(r[POOL_TARGET_AT + 1]) ? [[String(r[0]), r[POOL_TARGET_AT + 1] as string[]] as const] : [])));
/** pool.json 행 → slug별 대상 태그(망가진 칸은 빈 배열) */
export function targetsOf(rows: readonly unknown[][]): Map<string, string[]> {
  return new Map(rows.map((r) => { const t = r[POOL_TARGET_AT]; return [String(r[0]), Array.isArray(t) ? t.filter((x): x is string => typeof x === 'string') : []]; }));
}

// 번들 <script>는 domain·application만 import(AC-64) — 화면 스크립트가 쓰는 core 선반 함수·글자를 여기서 다시 내보낸다
export { progressOf, savedProgressText, PROGRESS_PREFIX, continueItems } from '@gonggokok/core/saved-progress';
export { draftLibrary } from '@gonggokok/core/draft-library';
export { latestDraft, LAST_DRAFT_KEY, compareLine, HOME_SHELF_COPY } from '@gonggokok/core';
export type { ShelfRow } from '@gonggokok/core';

export function withTargets<T extends {slug:string}>(rows: T[], tags: Map<string, string[]>, facets?: Map<string, string[]>) {
  return rows.map(row => ({...row, target: tags.get(row.slug)?.join(' · ') || null, ...(facets?.has(row.slug) ? { facets: facets.get(row.slug)! } : {})}));
}
