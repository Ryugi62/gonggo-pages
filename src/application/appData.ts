// SPEC §60 — 앱이 원격으로 읽는 자료(app-data)·상태 파일. 순수 함수만(파일 I/O는 scripts/app-data.ts).
import { isOpen, deadlineTimeOf } from '../domain/freshness.ts';
import { audienceOf } from '../domain/bodyElig.ts';
import type { PublicListing } from '../domain/listing.ts';
import { applyAiBan, shelfTopicOf } from '@gonggokok/core';

/** §64 앱이 읽는 공고 = 웹 화면과 같은 AI 판정 — 원문 금지 인용(kit.aiBanQuote)이 있으면 FORBIDDEN(core applyAiBan 한 곳, 웹 data.ts와 같은 함수). 12/16 실측: 빠지면 웹 상세 금지 22건이 앱에선 규정 없음 */
export const appDataListings = <T extends { slug: string; aiUse: string }>(listings: T[], kit: Record<string, { aiBanQuote?: string | null } | undefined> | null | undefined): T[] => applyAiBan(listings, kit);

export interface CatalogRow {
  slug: string;
  name: string;
  organizer: string | null;
  category: string;
  deadline: string | null;
  deadlineTime: string | null;
  hasEligibility: boolean; // 12/15 앱 8차 r1 — 같은 대회 여러 slug를 앱이 합칠 때 자격 인용 있는 행을 남기려고
  rolling: boolean;
  aiUse: string;
  prize: string | null; // §64 목록 행 비교 줄(혜택)
  shelf: string; // §110 화면 주제 — 앱의 첫 화면이 이 값으로 나눈다
  target: string | null; // §64 대상 태그를 「 · 」로 — 앱 번들 목록(target)과 같은 꼴
}
export interface StatusDoc {
  generatedAt: string;
  open: number;
  total: number;
  newSlugs: string[];
  channels: Record<string, { n: number; error: string | null }>;
}

export const catalogRows = (listings: PublicListing[], today: string, nowHM?: string): CatalogRow[] =>
  listings.filter((l) => isOpen(l, today, nowHM)).map((l) => ({
    slug: l.slug, name: l.name, organizer: l.organizer, category: l.category, deadline: l.deadline, deadlineTime: deadlineTimeOf(l.deadlineTime), hasEligibility: !!l.eligibilityQuote, rolling: l.rolling, aiUse: l.aiUse,
    prize: l.prize ?? null, target: audienceOf(l).join(' · ') || null, shelf: shelfTopicOf(l),
  }));

export const detailDoc = (l: PublicListing) => ({
  slug: l.slug, name: l.name, organizer: l.organizer, category: l.category, deadline: l.deadline, deadlineTime: l.deadlineTime,
  rolling: l.rolling, prize: l.prize, eligibilityQuote: l.eligibilityQuote, aiUse: l.aiUse, url: l.url, shelf: shelfTopicOf(l),
  raw: l, // 12/15 앱 검수 — 앱이 번들에 없는 새 공고도 준비 틀 후보를 같은 함수(prepCandidates)로 만든다(공개 페이지에 이미 나가는 공개 자료)
});

/** KST ISO(+09:00) */
export function kstIso(d: Date): string {
  const k = new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 19);
  return `${k}+09:00`;
}

export function statusDoc(a: { listings: PublicListing[]; today: string; now: Date; newSlugs: string[]; channels: StatusDoc['channels']; nowHM?: string }): StatusDoc {
  return {
    generatedAt: kstIso(a.now),
    open: a.listings.filter((l) => isOpen(l, a.today, a.nowHM)).length,
    total: a.listings.length,
    newSlugs: a.newSlugs,
    channels: a.channels,
  };
}

/** 이번 회차에 새로 생긴 열린 slug — 옛 목록에 없던 것만 */
export function newOpenSlugs(prev: PublicListing[], next: PublicListing[], today: string): string[] {
  const had = new Set(prev.map((l) => l.slug));
  return next.filter((l) => !had.has(l.slug) && isOpen(l, today)).map((l) => l.slug);
}

/** 같은 날 두 번 돌려도 앞 회차의 새 slug를 잃지 않게 합친다(날짜가 다르면 새로 시작) */
export function mergeNewSlugs(old: { date: string; slugs: string[] } | null, fresh: string[], today: string): { date: string; slugs: string[] } {
  const keep = old && old.date === today ? old.slugs : [];
  return { date: today, slugs: [...new Set([...keep, ...fresh])] };
}
