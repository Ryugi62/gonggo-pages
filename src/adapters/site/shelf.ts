// 새 첫 화면(SPEC §110)의 자료 — 열린 공고 모두(오디션까지)와 주제, 줄 가운데 자격 글, 큰 칸에 올릴지. 주제는 core shelfTopicOf 한 곳
import { aiPolishOnly, SHELF_TOPICS, SHELF_GROUPS, SHELF_COLOR, shelfTopicOf, shelfOrder, leadRows, whoLineText, canLead, cleanWho, encodePool, type ShelfTopic } from '@gonggokok/core';
import type { PublicListing } from '../../domain/listing.ts';
import { attachTracks } from '../../domain/tracks.ts';
import { listTargets } from '../../domain/bodyElig.ts';
import { deadlineTimeOf } from '../../domain/freshness.ts';
import { attachTargets } from '../../application/homeShelf.ts';
import { urlOrder, toCoreListing } from '../../application/startFlow.ts';
import { cleanTitle } from '../../application/findFlow.ts';
import { attachShelf, SHELF_WHO_MAX } from '../../application/shelfRows.ts';
import { whoOfRow } from '../../application/listWho.ts';
import { startPool } from './startPool.ts';
import { allListings, listings, bodyOf, whoRows, today, kitOf } from './data.ts';

/** 초안 다듬기만 되는 공고 — 줄에서도 금지라 하지 않는다 */
export const polishSet = new Set(allListings.filter((l) => aiPolishOnly(kitOf(l.slug)?.aiBanQuote)).map((l) => l.slug));
const topics = new Map(allListings.map((l) => [l.slug, shelfTopicOf(l)]));
export const topicOf = (l: { slug: string }): ShelfTopic => topics.get(l.slug)!;
const cut = (s: string) => (s.length > SHELF_WHO_MAX ? `${s.slice(0, SHELF_WHO_MAX)}…` : s);
export const whoText = (l: PublicListing): string => cut(whoLineText(l.eligibilityQuote, bodyOf(l.url)));
export type ShelfListing = PublicListing & { lead: boolean };
/** 화면 스크립트(all.json)와 같은 공고, 같은 넣은 순서 — 다르면 자료가 온 뒤 줄이 섞인다 */
const all: ShelfListing[] = urlOrder(listings).map((l) => ({ ...l, lead: canLead({ ...l, name: cleanTitle(l.name) }, bodyOf(l.url)) }));
const by = new Map<ShelfTopic, ShelfListing[]>(SHELF_TOPICS.map((t) => [t, shelfOrder(all.filter((l) => topicOf(l) === t), today)]));
export const topicRows = (t: ShelfTopic): ShelfListing[] => by.get(t)!;
/** 지금 열린 공고가 있는 주제만 */
export const shelfGroups = SHELF_GROUPS.map(([name, list]) => ({ name, topics: (list as readonly ShelfTopic[]).map((t) => ({ t, n: topicRows(t).length, color: SHELF_COLOR[t] })).filter((x) => x.n) })).filter((g) => g.topics.length);
export const shelfTopics = shelfGroups.flatMap((g) => g.topics);
export const shelfLead = (t: ShelfTopic, k: number) => leadRows(topicRows(t), k, today);

const leadOk = new Set(all.filter((l) => l.lead).map((l) => l.slug));
/** 아무 목록에서나 큰 칸 k개 */
export const leadsOf = (rows: readonly PublicListing[], k: number): PublicListing[] => leadRows(shelfOrder(rows.map((l) => ({ ...l, lead: leadOk.has(l.slug) })), today), k, today);

/** /start/all.json — 추천 자료(pool.json)와 같은 칸에 주제 칸을 더한 것. 목록이 안 쓰는 조항·심사·제출물은 비운다 */
export const shelfPool = () => {
  const inPool = new Set(startPool().map((r) => String(r[0])));   // 추천 자료에 없는 공고(오디션)는 앱이 원문 주소를 여기서 읽는다
  const rows = attachTracks(attachTargets(encodePool(all.map((l) => ({ ...toCoreListing(l), clauses: [], judging: null, deliverable: null, url: inPool.has(l.slug) ? '' : l.url, agency: whoRows.get(l.slug)?.agency }))), new Map(all.map((l) => [l.slug, listTargets(l)])), new Map(all.map((l) => [l.slug, l.tags]))), new Map(all.flatMap((l) => (l.tracks ? [[l.slug, l.tracks] as const] : []))));
  return attachShelf(rows, new Map(all.map((l) => { const own = cleanWho(toCoreListing(l).eligibilityQuote ?? ''), w = whoText(l); return [l.slug, { t: SHELF_TOPICS.indexOf(topicOf(l)), who: own && cut(own) === w ? null : w, lead: l.lead }]; })));
};
/** /start/t/<번호>.json — 상세 왼쪽 같은 주제 목록. [slug, 이름, 마감, 시각] */
export const topicFile = (t: ShelfTopic) => topicRows(t).map((l) => [l.slug, cleanTitle(l.name), l.deadline, deadlineTimeOf(l.deadlineTime) ?? null]);
/** 상세 아래 이어 보기 — 같은 주제에서 이 공고 다음 차례. 오늘 마감은 뺀다 */
export function nextInTopic(l: { slug: string }, n: number): ShelfListing[] {
  const rows = topicRows(topicOf(l)), at = rows.findIndex((x) => x.slug === l.slug);
  return [...rows.slice(at + 1), ...rows.slice(0, Math.max(at, 0))].filter((x) => x.slug !== l.slug && x.deadline !== today).slice(0, n);
}
export const orgOf = (l: PublicListing) => whoOfRow(l, whoRows.get(l.slug)?.agency) ?? l.category;
