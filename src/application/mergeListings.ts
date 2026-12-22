// SPEC §31 — 병합 빌드: 라이브 URL(옛 slug)은 하나도 없애지 않고, 지금 열린 공고(새·갱신)를 더한다.
// 9617fee: 새 export가 만료 행을 빼서 옛 /g/ URL 1,100개(검색 착지 45%)가 사라질 뻔했다 → 옛 목록은 마감 페이지로 남긴다.
import type { PublicListing } from '../domain/listing.ts';
import { reconcileDeadlineTime } from '../domain/freshness.ts';
import { scrubQuote, isOptionListQuote, tidyOptionList } from '../domain/quoteScrub.ts';
import { findInternalJudgement } from '../domain/privacy.ts';
import { parseConstraints, tagsFor } from '../domain/eligibility.ts';
import { scrubTitle } from '../domain/titleScrub.ts';
import { assertPublicSafe } from './exportPublicListings.ts';
import { isTakenDown, type TakedownEntry } from '../domain/takedown.ts';

const urlKey = (u: string) => u.replace(/#.*$/, '').replace(/\/$/, '');
const order = (a: PublicListing, b: PublicListing) =>
  (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') || a.name.localeCompare(b.name, 'ko');

/** 옛 목록·새 목록 모두 — 자격 인용의 내부 분석 메모를 걷어 낸다(조항 인용에 있으면 그 조항만 뺀다). 바뀐 공고는 조건·태그도 다시 읽는다. */
export function scrubListing(l: PublicListing): PublicListing {
  const clauses = l.clauses.filter((c) => findInternalJudgement(c.quote).length === 0);
  if (l.eligibilityQuote && isOptionListQuote(l.eligibilityQuote)) { // 선택지 목록 인용은 정리하고(제한 없음만·지역 제한이면 버림), 그 목록에서 읽은 조건·칩도 다시 읽는다
    const eligibilityQuote = tidyOptionList(l.eligibilityQuote);
    const constraints = parseConstraints(eligibilityQuote ?? '', l.name);
    return { ...l, clauses, eligibilityQuote, constraints, tags: tagsFor(eligibilityQuote ?? '', l.name, constraints) };
  }
  if (!l.eligibilityQuote || findInternalJudgement(l.eligibilityQuote).length === 0 && !/AI\s*과거\s*수상작/.test(l.eligibilityQuote)) return clauses.length === l.clauses.length ? l : { ...l, clauses };
  const eligibilityQuote = scrubQuote(l.eligibilityQuote);
  const constraints = parseConstraints(eligibilityQuote ?? '', l.name);
  return { ...l, clauses, eligibilityQuote, constraints, tags: tagsFor(eligibilityQuote ?? '', l.name, constraints) };
}

/** takedown = SPEC §56 게시 종료 목록(data/takedown.json) — 옛·새 목록 어디에 있어도 뺀다. */
/** opts.keepPrev = 같은 slug·주소의 옛 공고는 옛 값 그대로(매일 수집의 얇은 행이 다듬은 값을 덮지 않게, SPEC §60 AC-60-2) */
export function mergeListings(prev: PublicListing[], fresh: PublicListing[], takedown: readonly TakedownEntry[] = [], opts: { keepPrev?: boolean } = {}): PublicListing[] {
  if (takedown.length) { prev = prev.filter((l) => !isTakenDown(l, takedown)); fresh = fresh.filter((l) => !isTakenDown(l, takedown)); }
  const freshBySlug = new Map(fresh.map((l) => [l.slug, l]));
  const freshByUrl = new Map(fresh.map((l) => [urlKey(l.url), l]));
  const used = new Set<string>();
  const out: PublicListing[] = [];
  for (const p of prev) {
    const f = freshBySlug.get(p.slug) ?? freshByUrl.get(urlKey(p.url));
    if (f) {
      used.add(f.slug);
      out.push(opts.keepPrev ? p : { ...f, slug: p.slug }); // 갱신 값, 주소(slug)는 옛 것 그대로(keepPrev면 옛 값 그대로)
    } else out.push(p); // 새 목록에 없는 옛 공고 = 마감 페이지로 보존
  }
  for (const f of fresh) if (!used.has(f.slug)) out.push(f);
  const seen = new Set<string>();
  const uniq = out.filter((l) => (seen.has(l.slug) ? false : (seen.add(l.slug), true)));
  const titled = uniq.flatMap((l) => { const t = scrubTitle(l.name); // 옛 목록: 중복 표시 공고는 URL·앱 번들 slug 보존(9617fee)을 위해 메모만 걷고 남긴다. 요청에 의한 비공개만 뺀다.
    return t.reason === 'hidden' ? [] : [t.name === l.name ? l : { ...l, name: t.name }]; });
  const merged = titled.map(scrubListing).map(reconcileDeadlineTime).sort(order);
  assertPublicSafe(merged);
  return merged;
}
