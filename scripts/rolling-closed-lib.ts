// SPEC §85 — 기업마당 밖 상시 공고의 원문 상태 읽기. 화면이 안 쓰는 파일이라 화면 잠금에 안 걸리게 scripts에 둔다. 순수.
import type { DeadlineFix } from '../src/application/deadlineFix.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import { isOpen } from '../src/domain/freshness.ts';

/** 온통청년 정책 번호(주소 끝) */
export const youthId = (url: string): string | null => /^https?:\/\/www\.youthcenter\.go\.kr\/.*\/ythPlcyDetail\/(\d+)/.exec(url)?.[1] ?? null;

/** 온통청년 찾기(pubot/search/portalPolicySearch) 답 → 정책 번호 → 신청 상태(상시·진행중·마감). 망가졌거나 비었으면 null */
export function youthStates(payload: string): Map<string, string> | null {
  try {
    const rows = (JSON.parse(payload) as { searchResult?: { youthpolicy?: { DOCID?: string; APLY_PRD_SE_CD?: string }[] } }).searchResult?.youthpolicy;
    if (!rows?.length) return null;
    return new Map(rows.filter((r) => r.DOCID && r.APLY_PRD_SE_CD).map((r) => [r.DOCID!, r.APLY_PRD_SE_CD!]));
  } catch { return null; }
}
/** 원문이 마감일 때만 근거 문장. 목록에 없다는 것만으로는 닫지 않는다 */
export const youthClosedQuote = (state: string | undefined): string | null => (state === '마감' ? '온통청년 신청기간: 마감' : null);

/** 슈퍼팀 지원금 이름(주소 끝) */
export const superteamSlug = (url: string): string | null => /^https?:\/\/earn\.superteam\.fun\/grants\/([^/?#]+)/.exec(url)?.[1] ?? null;
export const PAUSED_QUOTE = 'Applications Paused (슈퍼팀 지원 멈춤)';
export const REOPEN_QUOTE = 'Apply Now (슈퍼팀 지원 다시 받음)';
/** 쪽에 실린 그 지원금 자기 칸(slug부터 다음 slug 전까지)의 isPaused. 칸이 없으면 null */
export function superteamPaused(html: string, slug: string): boolean | null {
  const t = html.replace(/\\"/g, '"'), key = `"slug":"${slug}"`;
  for (let i = t.indexOf(key); i >= 0; i = t.indexOf(key, i + key.length)) {
    const end = t.indexOf('"slug":"', i + key.length), own = t.slice(i + key.length, end < 0 ? undefined : end);
    const m = /"isPaused":(true|false)/.exec(own);
    if (m) return m[1] === 'true';
  }
  return null;
}

/** 요즘것들은 지운 글을 404 쪽으로 보낸다. 잠깐 막힌 것과 가르려고 쪽 제목까지 본다 */
export const allforyoungGone = (status: number, html: string): string | null =>
  status === 404 && /<title>\s*404 - 요즘것들/.test(html) ? '요즘것들 원문 글이 지워짐(404)' : null;

const READABLE = (u: string) => !!youthId(u) || !!superteamSlug(u) || /^https?:\/\/(?:www\.)?allforyoung\.com\/posts\/\d+/.test(u);
/** 다시 볼 공고: 열린 상시 공고 가운데 원문 상태를 기계로 읽을 수 있는 곳 */
export const rollingTargets = (listings: PublicListing[], today: string): PublicListing[] =>
  listings.filter((l) => l.rolling && isOpen(l, today) && READABLE(l.url));
/** 지원 멈춤으로 닫은 슈퍼팀 공고 — 다시 받으면 연다 */
export const reopenTargets = (listings: PublicListing[], fixes: ReadonlyMap<string, DeadlineFix>): PublicListing[] =>
  listings.filter((l) => !l.rolling && l.deadline === null && fixes.get(l.url)?.closed && fixes.get(l.url)!.quote === PAUSED_QUOTE);
