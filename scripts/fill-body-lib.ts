import { isOpen } from '../src/domain/freshness.ts';
import type { BodyRow } from '../src/adapters/bodyStore.ts';

/** 이번 회차에 그대로 남길 공고 내용 — 열린 공고면 어느 사이트든 남긴다(자동으로 못 읽는 사이트의 글은 손으로 넣은 것이라 지우면 되살릴 수 없다). 빈 행만 again보다 오래되면 다시 본다 */
export function keptBodies(listings: readonly { url: string; deadline: string | null }[], have: ReadonlyMap<string, BodyRow>, today: string, again: string): BodyRow[] {
  return listings.flatMap((l) => { const r = have.get(l.url); return r && (!l.deadline || isOpen(l as Parameters<typeof isOpen>[0], today)) && (r.lines.length || r.at > again) ? [r] : []; });
}
