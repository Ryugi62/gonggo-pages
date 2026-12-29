// SPEC v1.0 AC-40~42 — 내 조건 → 추천 3개 → 준비 틀. 판단은 전부 공용 core(@gonggokok/core, 앱·미니앱과 같은 코드),
// 여기는 웹 공개 공고 → core 공고 옮기기와 화면 모델만.
import {
  eligibilityEvidence, judgeEligibility, quoteAgeRange, STATUSES, type Conditions, isAudition, isOpen, decodePool as decodeCore, type Listing as CoreListing, type ClauseKind,
} from '@gonggokok/core';
import type { PublicListing } from '../domain/listing.ts';
import { nameDue, rollRows, withTrack, type DeadlineTrack } from '../domain/tracks.ts';

/** 부문마다 마감이 다른 공고에만 붙는 칸(§70) */
export type Tracked = { track?: string; tracks?: readonly DeadlineTrack[] };
export { withTrack, nameDue };
import type { PrepSource } from './prepSources.ts';

export {
  recommend, buildPrepFrame, hasOfficialCriteria, toMarkdown, toAiPrompt, NO_GHOSTWRITING, recommendFor, openFrame,
  parseConditions, parseUsage, emptyUsage, canOpenFrame, FREE_LIMITS, encodePool,
  NOT_IN_SOURCE, JUDGES_NOT_PUBLIC, buildAwardReview, LIBERAL_ARTS, isLiberalArtsPick, liberalArtsConditions,
  MEET_MODES, MIX_PREFS, GRADES, GENDERS, GENDER_CONSENT, PREFS_NOTE, parseMatchPrefs, publicPrefs, IDEA_LINE_LABEL, IDEA_LINE_MAX, ideaLineProblem, toTeamCard,
  START_STEPS, canAdvance, answersToConditions, progressText, pickCard, pickWhy, frameSourceLabel, STATUSES, FIELDS, GOALS, HOURS, MODES, REGIONS,
  INTAKE_QUESTIONS, intakeToConditions, intakeSummary, NO_ANSWERS, parseAnswers, SCREEN_COPY, TAPS_TO_PREP, HEADER_ICON, EMPTY_STATE, INTAKE_NOTE,
} from '@gonggokok/core';
export type { IntakeAnswers } from '@gonggokok/core';
export type { Recommendation, Conditions, PrepFrame, Usage, ListingSource, UsageStore, OpenFrameResult, Answers, StepKey, PickCard } from '@gonggokok/core';

/** pool.json을 풀면서 부문마다 마감이 다른 공고는 지금 마감으로(§70) — 화면이 모두 이 함수로 푼다 */
export const decodePool = (rows: Parameters<typeof decodeCore>[0], now = kstNow()): (CoreListing & Tracked)[] => rollRows<CoreListing & Tracked>(decodeCore(rows), rows as unknown as unknown[][], now.today, now.hm);

const KEEP_CLAUSES: ClauseKind[] = ['ELIGIBILITY', 'ONSITE', 'TEAM'];
const cut = (s: string | null, n: number) => (s && s.length > n ? `${s.slice(0, n)}…` : s);

const PRE_FOUNDER = /(?:청년\s*)?\(?예비\s*\)?\s*창업자/;
/** 추천 자료에 싣는 자격 인용 — 확인 못 한 공고는 「확인 필요」 옆에 앞머리만, 다른 나라만 받는 공고는 그 말(abroad)이 답이라 싣지 않는다(§67, 전송 크기) */
const poolQuote = (l: PublicListing): string | null => {
  const q = l.eligibilityQuote;
  if (!q || l.constraints.abroad) return null;
  const short = cut(q, !/[가-힣]/.test(q) ? 50 : l.constraints.unsure ? 80 : 120)!, late = short === q ? null : PRE_FOUNDER.exec(q)?.[0];
  return late && !PRE_FOUNDER.test(short) ? `${short} ${late}` : short; // 줄인 글 뒤쪽의 「청년 예비창업자」가 빠지면 받는 사람에게 못 낸다고 한다(§117, 남원 특례보증)
};

/** lending = 원문에 빌려 주는 말이 있음(adapters/lendingStore, 12/26) — core notWritingSupport가 이름과 함께 본다 */
export function toCoreListing(l: PublicListing, p?: PrepSource, lending?: boolean): CoreListing {
  return {
    slug: l.slug, name: l.name, category: l.category, deadline: l.deadline, deadlineTime: l.deadlineTime, rolling: l.rolling, url: l.url,
    organizer: l.organizer, prize: l.prize, eligibilityQuote: poolQuote(l), constraints: l.constraints,
    clauses: (l.clauses ?? []).filter((c) => KEEP_CLAUSES.includes(c.kind) && !(c.kind === 'ELIGIBILITY' && (l.eligibilityQuote || l.constraints.abroad))).map((c) => ({ kind: c.kind, quote: cut(c.quote, 80)! })),
    aiUse: l.aiUse ?? 'UNSTATED', judging: p?.judging ?? null, deliverable: p?.deliverable ?? null, ...(lending ? { lending: true } : {}), ...(l.formOnly ? { formOnly: true } : {}),
  };
}

/** pool.json에 실리는 공고와 그 순서 — 같은 출처 주소끼리 모아 둔다(전송 gzip이 비슷한 글을 한 창에서 접는다, §55).
 *  찾기의 서버 첫 30줄도 이 순서로 findRows에 넣는다 — 같은 날 마감끼리는 넣은 순서를 따르므로, 다르면 자료가 온 뒤 줄이 섞인다(12/27 받는 동안 모습) */
export const poolOrder = <T extends PublicListing>(listings: readonly T[], today: string): T[] => urlOrder(listings.filter((l) => isOpen(l, today) && !isAudition(l)));
export function urlOrder<T extends { url: string }>(listings: readonly T[]): T[] {
  const key = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '');
  return [...listings].sort((a, b) => { const x = key(a.url), y = key(b.url); return x < y ? -1 : x > y ? 1 : 0; });
}

// AC-67-6 원문과 상세 자료는 유지하고 추천용 미확인 인용만 줄인다.
const profiles: Conditions[] = STATUSES.flatMap(status => [null, 19, 30].flatMap(age => {
  const c: Conditions = {status, age, field:'무관', goals:[], hoursPerWeek:8, region:null, mode:'온라인만'};
  return status === '졸업·취준' ? [c, {...c, employed:true as const}] : [c];
}));
function compactQuote(l: CoreListing): CoreListing {
  const q = l.eligibilityQuote;
  if (!l.constraints.unsure || !q || q.length <= 34 || !/[가-힣]/.test(q)) return l;
  const prefix = Array.from(q).slice(0,32).join('').trimEnd();
  if (!prefix || (PRE_FOUNDER.test(q) && !PRE_FOUNDER.test(prefix))) return l;
  const short = {...l, eligibilityQuote:prefix + '…'};
  if (String(quoteAgeRange(q)) !== String(quoteAgeRange(prefix))) return l;
  return profiles.every(c => judgeEligibility(l,c) === judgeEligibility(short,c) &&
    eligibilityEvidence(l,c).verdict === eligibilityEvidence(short,c).verdict &&
    eligibilityEvidence(l,c,'ranking').verdict === eligibilityEvidence(short,c,'ranking').verdict) ? short : l;
}

/** 추천 재료 — 열린 공고만, 오디션류 제외, 인용은 짧게. lend = 빌려 주는 공고 slug */
export function buildPool(listings: PublicListing[], prep: Record<string, PrepSource>, today: string, lend: ReadonlySet<string> = new Set(), agency: ReadonlyMap<string, string> = new Map(), cash: ReadonlyMap<string, NonNullable<CoreListing['cash']>> = new Map()): CoreListing[] {
  return poolOrder(listings, today).map((l) => { const c = compactQuote(toCoreListing(l, prep[l.slug], lend.has(l.slug))), ag = agency.get(l.slug), won = cash.get(l.slug); return { ...c, ...(ag ? { agency: ag } : {}), ...(won ? { cash: won } : {}) }; });   // §89 19칸 = 기업마당 사업수행기관
}

/** 오늘(KST) YYYY-MM-DD — 화면 스크립트가 날짜 계산을 직접 하지 않게(AC-64) */
export const kstToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(now);
/** 지금(KST) 날짜와 HH:MM — 오늘 마감인 공고가 시각까지 지났는지 볼 때(12/21 검수: 끝난 공고가 「오늘 마감」으로 보임) */
export const kstNow = (now = new Date()): { today: string; hm: string } => {
  const kst = new Date(now.getTime() + 9 * 3600_000).toISOString();
  return { today: kst.slice(0, 10), hm: kst.slice(11, 16) };
};

/** §55 5회차(검수 4회차 r1·r3): 라디오 한 묶음만 있는 질문은 고르는 순간 다음으로(「다음」 탭 0). 상황(나이 칸)·마지막(지역 칩)·여러 개 고르기(목표)는 그대로. */
export const AUTO_ADVANCE_STEPS: ReadonlySet<string> = new Set(['field', 'hours']);
export const AUTO_ADVANCE_MS = 200;
