// SPEC §76 — 쪽마다 「내용이 정말 바뀐 때」. 내용 지문이 앞 판과 같으면 앞 날짜를 그대로 쓴다. 순수 함수, 읽고 쓰기는 scripts/page-dates.ts.
import type { PublicListing } from '../domain/listing.ts';
import { isOpen } from '../domain/freshness.ts';
import { withTrack, type DeadlineTrack } from '../domain/tracks.ts';

/** 주소 → [내용 지문, 바뀐 때(KST ISO)] */
export type PageDates = Record<string, [hash: string, at: string]>;
export interface DetailParts { lines: readonly string[]; kit?: Record<string, unknown> | null; prep?: Record<string, unknown> | null; tracks?: readonly DeadlineTrack[] }

/** 상세 — 그 공고의 자료만 본다. 남은 날(D-n), 비슷한 대회, 단추, 화면 모양이 바뀐 것은 내용이 바뀐 것이 아니다 */
export function detailContent(raw: PublicListing, p: DetailParts, today: string, nowHM: string): string {
  const l = withTrack(raw, p.tracks, today, nowHM);
  const { name, category, deadline, deadlineTime, rolling, url, organizer, prize, eligibilityQuote, tags, constraints, clauses, aiUse } = l;
  const k = p.kit ?? {};
  return JSON.stringify([name, category, deadline, deadlineTime, rolling, url, organizer, prize, eligibilityQuote, tags, constraints, clauses, aiUse,
    p.lines, k.purposeQuote ?? null, k.criteriaQuote ?? null, k.judgesQuote ?? null, k.aiBanQuote ?? null, p.prep?.judging ?? null, p.prep?.deliverable ?? null, p.tracks ?? null,
    ...(k.criteriaLines ? [k.criteriaLines] : []),
    isOpen(l, today, nowHM)]);
}

/** 글 속에서 날마다 저절로 바뀌는 것 — 날짜, 건수, 남은 날 */
const DAILY = /\d{4}-\d{2}-\d{2}|(?:\d{4}년 )?\d{1,2}월(?: \d{1,2}일)?(?:\([월화수목금토일]\))?|[\d,]+건|D-(?:\d+|day)/g;

/** 목록과 그 밖의 쪽 — 실린 공고가 있으면 그 공고들(차례 없이), 없으면 본문 글(날짜와 건수는 뺌) */
export function listContent(html: string, contentOf: (slug: string) => string): string {
  const main = html.match(/<main[\s\S]*<\/main>/)?.[0] ?? '';
  const slugs = [...new Set([...main.matchAll(/href="\/g\/([^/"]+)\/"/g)].map((m) => m[1]))].sort();
  if (slugs.length) return JSON.stringify(slugs.map((s) => [s, contentOf(s)]));
  return main.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(DAILY, ' ').replace(/\s+/g, ' ').trim();
}

export function stampPages(contents: Record<string, string>, prev: PageDates, now: string, hashOf: (s: string) => string = (s) => s): PageDates {
  return Object.fromEntries(Object.entries(contents).map(([path, c]) => {
    const h = hashOf(c), was = prev[path];
    return [path, was?.[0] === h ? was : [h, now]];
  }));
}

export const changedPaths = (prev: PageDates, next: PageDates): string[] => Object.keys(next).filter((p) => prev[p]?.[1] !== next[p][1]);

export function setLastmod(xml: string, dates: PageDates): string {
  return xml.replace(/<loc>([^<]+)<\/loc><lastmod>[^<]*<\/lastmod>/g, (_, loc: string) => {
    const at = dates[new URL(loc).pathname]?.[1];
    return `<loc>${loc}</loc>${at ? `<lastmod>${at}</lastmod>` : ''}`;
  });
}

export const setDateModified = (html: string, at: string): string => html.replace(/"dateModified":"\d{4}-\d{2}-\d{2}"/g, `"dateModified":"${at.slice(0, 10)}"`);
