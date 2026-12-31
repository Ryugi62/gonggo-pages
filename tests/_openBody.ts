import { execFileSync } from 'node:child_process';
import { readBodies, type BodyRow } from '../src/adapters/bodyStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { isClosed } from '../src/domain/freshness.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';

const today = process.env.TODAY ?? todayKst();
/** 실제 공고의 옮긴 글을 볼 때 쓴다. 마감되면 매일 회차가 글을 지우므로 그때만 null, 열려 있는데 글이 없으면 유실이라 멈춘다 */
export function openBody(slug: string): { l: PublicListing; body: BodyRow } | null {
  const l = readListings(LISTINGS_PATH).listings.find((x) => x.slug === slug);
  if (!l) throw Error(`${slug} 공고가 자료에서 사라짐`);
  const body = readBodies().get(l.url);
  if (body?.lines.length) return { l, body };
  if (!isClosed(l, today)) throw Error(`${slug} 열린 공고의 내용이 사라짐`);
  return null;
}
/** 저장된 지난 자료에서 사람이 옮긴 글 가운데, 공고가 아직 열려 있는데 없어지거나 바뀐 주소 */
export function lostHand(before: Iterable<BodyRow>, now: ReadonlyMap<string, BodyRow>, listings: readonly PublicListing[], day = today): string[] {
  const open = new Set(listings.filter((l) => !isClosed(l, day)).map((l) => l.url));
  return [...before].filter((r) => r.hand && open.has(r.url) && (!now.get(r.url)?.hand || JSON.stringify(now.get(r.url)!.lines) !== JSON.stringify(r.lines))).map((r) => r.url);
}
export const savedBodies = (): BodyRow[] => execFileSync('git', ['show', 'HEAD:data/body.jsonl'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean).map((x) => JSON.parse(x) as BodyRow);
