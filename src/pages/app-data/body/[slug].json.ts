import type { APIRoute } from 'astro';
import { allListings, today, nowHM, kitOf, prepOf, bodyOf } from '../../../adapters/site/data.ts';
import { audienceOf } from '../../../domain/bodyElig.ts';
import { isClosed } from '../../../domain/freshness.ts';
import type { PublicListing } from '../../../domain/listing.ts';
import { noticeDoc } from '../../../application/noticeDoc.ts';
import { OPPORTUNITIES, TRACKS } from '../../../portfolio/content.ts';

// SPEC §111 — 열린 공고마다 공고 내용 하나. 독립 앱이 상세를 열 때만 받는다
export function getStaticPaths() {
  return allListings.filter((l) => !isClosed(l, today, nowHM)).map((l) => ({ params: { slug: l.slug }, props: { l } }));
}
export const GET: APIRoute<{ l: PublicListing }> = ({ props: { l } }) => {
  const pf = TRACKS.flatMap((t) => OPPORTUNITIES[t]).find((o) => o.slug === l.slug);
  return new Response(JSON.stringify(noticeDoc({ l, closed: false, lines: bodyOf(l.url), audience: audienceOf(l), kit: kitOf(l.slug), prep: prepOf(l.slug) }, pf)), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
