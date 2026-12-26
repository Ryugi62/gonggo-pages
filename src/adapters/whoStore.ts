// 어댑터: 커밋된 기업마당 목록 칸(data/bizinfo-who.json, 수집기 bizinfo_who) → slug별 사업수행기관·등록일(SPEC §89, 12/26 같은 이름 줄).
// 화면(목록·찾기)과 추천 자료(pool.json 19칸)가 같은 표를 쓴다. 상세 쪽 자료에는 싣지 않는다.
import { existsSync, readFileSync } from 'node:fs';
import { agencyName } from '@gonggokok/core';
import type { PublicListing } from '../domain/listing.ts';

export interface WhoRow { agency?: string; posted?: string }
type Raw = Record<string, { agency?: string | null; posted?: string | null }>;
const readRaw = (path = 'data/bizinfo-who.json'): Raw => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});
const pblanc = (url: string): string | null => url.match(/[?&]pblancId=(PBLN_\d+)/)?.[1] ?? null;

/** 기업마당 글만. 수행기관은 주최가 빈 글에만(주최가 먼저다), 직접수행 같은 말은 뺀다 */
export function readWho(listings: readonly PublicListing[], raw: Raw = readRaw()): Map<string, WhoRow> {
  const out = new Map<string, WhoRow>();
  for (const l of listings) {
    const id = pblanc(l.url), r = id ? raw[id] : undefined;
    if (!r) continue;
    const agency = l.organizer?.trim() ? null : agencyName(r.agency);
    const row: WhoRow = { ...(agency ? { agency } : {}), ...(r.posted ? { posted: r.posted } : {}) };
    if (row.agency || row.posted) out.set(l.slug, row);
  }
  return out;
}
