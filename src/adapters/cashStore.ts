// 어댑터: 원문 줄(body*.jsonl) → 공모전·해커톤의 상금(core Listing.cash 재료, §127). 맞는 대회 고르기만 쓴다. 규칙은 core cashFromLines 한 곳.
import { cashFromLines, type Listing as CoreListing } from '@gonggokok/core';
import { shownBodies, type BodyRow } from './bodyStore.ts';
import type { PublicListing } from '../domain/listing.ts';

export type CashMap = ReadonlyMap<string, NonNullable<CoreListing['cash']>>;
export function readCash(listings: readonly Pick<PublicListing, 'slug' | 'url' | 'category'>[], bodies: ReadonlyMap<string, BodyRow> = shownBodies()): CashMap {
  return new Map(listings.flatMap((l) => {
    const cash = l.category === '공모전' || l.category === '해커톤' ? cashFromLines(bodies.get(l.url)?.lines ?? []) : null;
    return cash ? [[l.slug, cash] as const] : [];
  }));
}
