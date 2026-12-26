// 어댑터: 커밋된 원문 파일(body*.jsonl + prep.json) → 빌려 주는 공고 slug(core Listing.lending 재료, 12/26). 화면·서버 입력·앱 자료가 같은 함수를 쓴다.
import { existsSync, readFileSync } from 'node:fs';
import { lendingSlugs } from '../domain/lending.ts';
import { shownBodies, type BodyRow } from './bodyStore.ts';
import type { PublicListing } from '../domain/listing.ts';

type Prep = Record<string, { judging?: string | null } | undefined>;
const readPrep = (): Prep => { if (!existsSync('data/prep.json')) return {}; const f = JSON.parse(readFileSync('data/prep.json', 'utf8')); return f.items ?? f; };

export function readLending(listings: readonly PublicListing[], bodies: Map<string, BodyRow> = shownBodies(), prep: Prep = readPrep()): Set<string> {
  return lendingSlugs(listings, (u) => bodies.get(u)?.lines ?? [], (s) => prep[s]?.judging);
}
