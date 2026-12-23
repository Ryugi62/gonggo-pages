// SPEC §69 — data/moved.json 읽고 쓰기 + 공고 주소로 묶인 자료 파일 옮기기.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { foldMoved, mergeSame, type Moved } from '../application/mergeSame.ts';
import type { PublicListing } from '../domain/listing.ts';
import { OPPORTUNITIES, TRACKS } from '../portfolio/content.ts';
import { shownBodies } from './bodyStore.ts';

export const MOVED_PATH = 'data/moved.json';
export const readMoved = (): Moved => (existsSync(MOVED_PATH) ? (JSON.parse(readFileSync(MOVED_PATH, 'utf8')) as Moved) : {});

/** 공고 주소(slug)가 열쇠인 자료 — 합칠 때 같이 옮긴다 */
const KEYED = ['data/kit.json', 'data/prep.json', 'data/criteria-verified.json'];

/** 같은 공고를 합치고 옛 주소와 준비 자료까지 저장한다. retire=false(매일 회차)면 새 사본만 버린다 */
export function mergeAndRemember(listings: PublicListing[], published: ReadonlySet<string>, retire: boolean): PublicListing[] {
  const bodies = shownBodies();
  const weight = (l: PublicListing) => (bodies.get(l.url)?.lines.join('').length ?? 0) + (l.eligibilityQuote?.length ?? 0);
  const flat = (s: string) => s.replace(/\s+/g, '');
  const says = (l: PublicListing, quote: string) => flat(bodies.get(l.url)?.lines.join('') ?? '').includes(flat(quote).replace(/…$/, ''));
  const keep = TRACKS.flatMap((t) => OPPORTUNITIES[t].map((o) => o.slug)).filter((s): s is string => !!s);
  const r = mergeSame(listings, { moved: readMoved(), weight, says, keep, published, retire });
  if (!retire) return r.listings;
  writeFileSync(MOVED_PATH, JSON.stringify(r.moved, null, 1) + '\n');
  for (const p of KEYED) if (existsSync(p)) writeFileSync(p, JSON.stringify(foldMoved(JSON.parse(readFileSync(p, 'utf8')), r.moved)) + '\n');
  return r.listings;
}
