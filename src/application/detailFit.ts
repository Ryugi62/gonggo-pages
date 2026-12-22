// U5 상세 판정 — 「내 조건이면 낼 수 있어요」 + 원문 한 줄 근거. 판정은 core eligibilityEvidence 한 곳.
import { SCREEN_COPY, eligibilityEvidence, cleanQuote, type Listing, type Conditions, type EligibilityVerdict } from '@gonggokok/core';

// 번들 스크립트는 domain·application만 import한다(AC-64) — 화면이 쓰는 core 글자·타입은 여기서 한 번 더 내보낸다
export const DETAIL_COPY = SCREEN_COPY.detail;

/** 상세 정보 행 이름 3개 — 판정 배지 아래 ListRow 한 꼴(웹 검수5 r1). core에 키가 없어 문 쪽 한 곳 */
export const DETAIL_ROW_LABELS = { deadline: '마감', eligibility: '자격', prize: '상금' } as const;
/** 답 없이 연 상세의 판정 자리 — 무엇을 하면 알려 주는지 말하고 질문 1로 잇는다(웹 19회차 r1). 돌아오면 기록상 이 상세 */
export const ASK_ANSWERS_LINE = '질문 3개에 답하면 나한테 맞는지 알려 드려요';
export const ASK_ANSWERS_HREF = '/start/?q=1';
export const ELIG_FALLBACK = '원문에서 확인해 주세요';
/** 자격 값은 없지만 같은 화면 아래 공고 내용에 자격이 실려 있을 때 */
export const ELIG_BELOW = '아래 공고 내용에 있어요';
/** 자격이 적힌 자리로 데려가는 값 — 「대학생 등」은 누가 더 되는지가 아래에 있다 */
export const eligJumps = (value: string): boolean => value === ELIG_BELOW || /대학생 등/.test(value);

const squash = (s: string): string => s.replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
/** 상세 부제 — 제목(titleNameFull)과 겹치면 생략(웹 10회차 r1: 부제가 제목을 그대로 반복). 겹침 = 한쪽이 다른 쪽을 품음 */
export function subtitleOf(shown: string, original: string): string | null {
  const a = squash(shown); const b = squash(original);
  if (!b || a === b || b.includes(a) || a.includes(b)) return null;
  return original;
}

/** 정보 행 3줄 — 마감(날짜 · D-day) · 자격(분류 칩 → 한국어 한 줄 → 안내) · 상금. 영어 원문 인용은 자격 값에 싣지 않는다 */
export function infoRows(o: { deadlineText: string | null; ddayLabel: string | null; tags: readonly string[]; eligLine?: string | null; prize?: string | null }): { label: string; value: string }[] {
  const eligLine = o.eligLine && /[가-힣]/.test(o.eligLine) && o.eligLine.length <= 48 ? o.eligLine : null;
  const tags = o.tags.filter((t) => t !== '신입생');   // 부르는 곳은 audienceOf(「대학생 등」)를 거친다 · §63 신입생은 입구 분류(파생) — 자격 줄엔 쓰지 않는다
  return [
    { label: DETAIL_ROW_LABELS.deadline, value: o.deadlineText ? (o.ddayLabel ? `${o.deadlineText} · ${o.ddayLabel}` : o.deadlineText) : '상시 모집' },
    { label: DETAIL_ROW_LABELS.eligibility, value: tags.length ? tags.join(' · ') : eligLine ?? ELIG_FALLBACK },
    ...(o.prize?.trim() ? [{ label: DETAIL_ROW_LABELS.prize, value: o.prize.trim() }] : []),   // 값 없는 상금 칸은 행을 숨긴다(웹 21회차 r1) — 자격 칸은 판정 문구라 그대로
  ];
}
export type { Listing, Conditions };

export interface FitView {
  /** 조건이 없으면 null(판정 못 함) */
  verdict: EligibilityVerdict | null;
  line: string;
  /** 공고 원문 자격 문장 — 없으면 null */
  quote: string | null;
}

export function fitView(l: Listing, c: Conditions | null): FitView {
  if (!c) return { verdict: null, line: SCREEN_COPY.detail.check!, quote: cleanQuote(l.eligibilityQuote) ?? l.clauses.find((x) => x.kind === 'ELIGIBILITY')?.quote ?? null };
  const ev = eligibilityEvidence(l, c);
  // 「안 맞음」은 원문 자격 문장이 있을 때만 말한다(문장 없이 안 맞는다고 단정하지 않는다 — core note가 「원문에 자격 문장 없음」인 경우)
  const no = ev.quote ? ev.note : SCREEN_COPY.detail.check!;
  return { verdict: ev.verdict, line: ev.verdict === '맞음' ? SCREEN_COPY.detail.fit! : ev.verdict === '확인 필요' ? SCREEN_COPY.detail.check! : no, quote: ev.quote };
}
