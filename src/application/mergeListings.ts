// SPEC §31 — 병합 빌드: 라이브 URL(옛 slug)은 하나도 없애지 않고, 지금 열린 공고(새·갱신)를 더한다.
// 9617fee: 새 export가 만료 행을 빼서 옛 /g/ URL 1,100개(검색 착지 45%)가 사라질 뻔했다 → 옛 목록은 마감 페이지로 남긴다.
import type { PublicListing } from '../domain/listing.ts';
import { reconcileDeadlineTime } from '../domain/freshness.ts';
import { scrubQuote, isOptionListQuote, tidyOptionList } from '../domain/quoteScrub.ts';
import { findInternalJudgement } from '../domain/privacy.ts';
import { bornYear, parseConstraints, tagsFor } from '../domain/eligibility.ts';
import { scrubTitle } from '../domain/titleScrub.ts';
import { eligSide, noAnswerQuote } from '../domain/extract.ts';
import { assertPublicSafe } from './exportPublicListings.ts';
import { isTakenDown, type TakedownEntry } from '../domain/takedown.ts';

// §85-9 신청 없는 정책과 접수 미확인 행사
const policyOnly = new Set([
  "20260408005400212642",
  "20260922005400113549",
  "20260922005400113550",
  "20260922005400113551",
  "20260922005400113554",
  "20260922005400113555",
  "20260923005400113559",
  "20260923005400113574",
  "20260923005400113589",
  "20261001005400213786",
  "20261001005400213787",
  "20261001005400213788",
  "20261001005400213790",
  "20261001005400213793",
  "20261002005400213813",
  "20261002005400213816",
  "20261002005400213817",
  "20261002005400213818",
  "20261002005400213820",
  "20261004005400113865",
  "20261004005400113866",
  "20261004005400113869",
  "20261004005400113870",
  "20261004005400113871",
  "20261004005400113897",
  "20261004005400213841",
  "20261004005400213847",
  "20261004005400213853",
  "20261004005400213855",
  "20261004005400213856",
  "20261004005400213894",
  "20261004005400213902",
  "20261006005400113907",
  "20261007005400213917",
  "20261007005400213926",
]);
const withoutApplication = (url: string) => {
  const id = /^https?:[/][/]www[.]youthcenter[.]go[.]kr[/].*[/]ythPlcyDetail[/]([0-9]+)(?:[/?#]|$)/.exec(url)?.[1];
  return !!id && policyOnly.has(id);
};
const urlKey = (u: string) => u.replace(/#.*$/, '').replace(/\/$/, '');
const order = (a: PublicListing, b: PublicListing) =>
  (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') || a.name.localeCompare(b.name, 'ko');

const isBadElig = (l: PublicListing): boolean => !!l.eligibilityQuote && (noAnswerQuote(l.eligibilityQuote) || eligSide(l.eligibilityQuote) !== l.eligibilityQuote);
/** 옛 값 유지 때도 자격이 잘렸거나 소개가 붙었으면 새로 읽은 자격으로 바꾼다 */
const healElig = (p: PublicListing, f: PublicListing): PublicListing => (isBadElig(p) && f.eligibilityQuote && !isBadElig(f) ? { ...p, eligibilityQuote: f.eligibilityQuote, constraints: f.constraints, tags: f.tags } : p);

/** 옛 목록·새 목록 모두 — 자격 인용의 내부 분석 메모를 걷어 낸다(조항 인용에 있으면 그 조항만 뺀다). 바뀐 공고는 조건·태그도 다시 읽는다. */
export function scrubListing(l: PublicListing): PublicListing {
  const clauses = l.clauses.filter((c) => findInternalJudgement(c.quote).length === 0);
  if (isBadElig(l)) { // 잘린 인용은 비우고(다음 회차가 원문에서 다시 채운다) ☞로 다른 칸이 붙은 인용은 자격 쪽만(12/22)
    const rest = eligSide(l.eligibilityQuote!), eligibilityQuote = noAnswerQuote(rest) ? null : rest;
    const constraints = parseConstraints(eligibilityQuote ?? '', l.name, bornYear(l.deadline));
    return scrubListing({ ...l, eligibilityQuote, constraints, tags: tagsFor(eligibilityQuote ?? '', l.name, constraints) });
  }
  if (l.eligibilityQuote && isOptionListQuote(l.eligibilityQuote)) { // 선택지 목록 인용은 정리하고(제한 없음만·지역 제한이면 버림), 그 목록에서 읽은 조건·칩도 다시 읽는다
    const eligibilityQuote = tidyOptionList(l.eligibilityQuote);
    const constraints = parseConstraints(eligibilityQuote ?? '', l.name, bornYear(l.deadline));
    return { ...l, clauses, eligibilityQuote, constraints, tags: tagsFor(eligibilityQuote ?? '', l.name, constraints) };
  }
  if (!l.eligibilityQuote || findInternalJudgement(l.eligibilityQuote).length === 0 && !/AI\s*과거\s*수상작/.test(l.eligibilityQuote)) return clauses.length === l.clauses.length ? l : { ...l, clauses };
  const eligibilityQuote = scrubQuote(l.eligibilityQuote);
  const constraints = parseConstraints(eligibilityQuote ?? '', l.name, bornYear(l.deadline));
  return { ...l, clauses, eligibilityQuote, constraints, tags: tagsFor(eligibilityQuote ?? '', l.name, constraints) };
}

// 12/22 검수 r3: 같은 대회를 다른 사이트에서 다시 모으면 옛 사본은 새 목록에 없어 옛 마감으로 열린 채 남았다(부산 AI 영상: 옛 사본 12/24, 원문은 두 곳 다 12/23).
// 옛 사본과 새 공고가 괄호 밖 이름이 같고 마감이 3일 안에서 어긋나면 둘 다 이른 날로 — 원문 표본 4건(위비티 3·링커리어 1) 모두 이른 날이 원문이었다.
// 괄호 밖 한글이 6자 미만이면(「BrandStorm - Prelims(Delhi)」처럼 괄호가 지역을 가르는 영문 행사) 엮지 않는다.
// 이른 날이면 놓치는 사람이 없고, 마감이 같아지면 목록의 같은 대회 묶기가 한 줄로 합친다. 상세 주소는 그대로.
const bodyKey = (n: string) => n.normalize('NFC').replace(/\([^)]*\)|\[[^\]]*\]|「[^」]*」|『[^』]*』|<[^>]*>/g, '').replace(/\s*(?:참여자|참가자|참여팀|참가팀)?\s*모집(?:\s*안내)?\s*$/, '').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
/** 「[강원] 2027년 마을기업 모집 공고」 — 지역만 다르면 다른 공고다(12/23: 대구 12/28이 강원·경남 12/30에 옮겨 붙었다) */
const regionOf = (n: string) => n.normalize('NFC').match(/^\s*\[(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\]/)?.[1];
const otherRegion = (a: string, b: string) => { const x = regionOf(a), y = regionOf(b); return !!x && !!y && x !== y; };
const DAY = 86_400_000, NEAR_DAYS = 3;
const gapDays = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY;
/** verified = 원문 주소 → 원문에서 확인한 마감. 그 날 그대로인 쪽은 안 옮기고, 묶음의 다른 쪽이 그날로 온다(12/25 NRO 오디션: 확인한 1/26이 사본의 1/25로 덮임) */
function alignStaleCopies(out: PublicListing[], stale: ReadonlySet<string>, verified: ReadonlyMap<string, string | null> = new Map()): PublicListing[] {
  const sure = (l: PublicListing) => !!l.deadline && verified.get(l.url) === l.deadline;
  const groups = new Map<string, PublicListing[]>();
  for (const l of out) { const k = bodyKey(l.name); if ((k.match(/[가-힣]/g) ?? []).length >= 6 && l.deadline) groups.set(k, [...(groups.get(k) ?? []), l]); }
  const fix = new Map<string, Pick<PublicListing, 'deadline' | 'deadlineTime'>>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    for (const l of g) {
      if (sure(l)) continue;
      const pick = g.filter((o) => o !== l && !otherRegion(o.name, l.name) && (stale.has(o.slug) || stale.has(l.slug) || sure(o)) && (sure(o) ? o.deadline !== l.deadline : o.deadline! < l.deadline!) && gapDays(o.deadline!, l.deadline!) <= NEAR_DAYS)
        .sort((x, y) => Number(sure(y)) - Number(sure(x)) || x.deadline!.localeCompare(y.deadline!))[0];
      if (pick) fix.set(l.slug, { deadline: pick.deadline, deadlineTime: pick.deadlineTime });
    }
  }
  return fix.size ? out.map((l) => (fix.has(l.slug) ? { ...l, ...fix.get(l.slug)! } : l)) : out;
}

/** takedown = SPEC §56 게시 종료 목록(data/takedown.json) — 옛·새 목록 어디에 있어도 뺀다. */
/** opts.keepPrev = 같은 slug·주소의 옛 공고는 옛 값 그대로(매일 수집의 얇은 행이 다듬은 값을 덮지 않게, SPEC §60 AC-60-2) */
export function mergeListings(prev: PublicListing[], fresh: PublicListing[], takedown: readonly TakedownEntry[] = [], opts: { keepPrev?: boolean; verified?: ReadonlyMap<string, string | null> } = {}): PublicListing[] {
  if (takedown.length) { prev = prev.filter((l) => !isTakenDown(l, takedown)); fresh = fresh.filter((l) => !isTakenDown(l, takedown)); }
  fresh = fresh.filter(l => !withoutApplication(l.url));
  const freshBySlug = new Map(fresh.map((l) => [l.slug, l]));
  const freshByUrl = new Map(fresh.map((l) => [urlKey(l.url), l]));
  const used = new Set<string>(), stale = new Set<string>();
  const out: PublicListing[] = [];
  for (const p of prev) {
    const f = freshBySlug.get(p.slug) ?? freshByUrl.get(urlKey(p.url));
    if (f) {
      used.add(f.slug);
      out.push(opts.keepPrev ? healElig(p, f) : { ...f, slug: p.slug }); // 갱신 값, 주소(slug)는 옛 것 그대로(keepPrev면 옛 값 그대로)
    } else { out.push(p); stale.add(p.slug); } // 새 목록에 없는 옛 공고 = 마감 페이지로 보존
  }
  for (const f of fresh) if (!used.has(f.slug)) out.push(f);
  const seen = new Set<string>();
  const uniq = alignStaleCopies(out, stale, opts.verified).filter((l) => (seen.has(l.slug) ? false : (seen.add(l.slug), true)));
  const titled = uniq.flatMap((l) => { const t = scrubTitle(l.name); // 옛 목록: 중복 표시 공고는 URL·앱 번들 slug 보존(9617fee)을 위해 메모만 걷고 남긴다. 요청에 의한 비공개만 뺀다.
    return t.reason === 'hidden' ? [] : [t.name === l.name ? l : { ...l, name: t.name }]; });
  const merged = titled.map(scrubListing).map(reconcileDeadlineTime).sort(order);
  assertPublicSafe(merged);
  return merged;
}
