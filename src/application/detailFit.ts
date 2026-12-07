// U5 상세 판정 — 「내 조건이면 낼 수 있어요」 + 원문 한 줄 근거. 판정은 core eligibilityEvidence 한 곳.
import { SCREEN_COPY, eligibilityEvidence, cleanQuote, type Listing, type Conditions, type EligibilityVerdict } from '@gonggokok/core';

// 번들 스크립트는 domain·application만 import한다(AC-64) — 화면이 쓰는 core 글자·타입은 여기서 한 번 더 내보낸다
export const DETAIL_COPY = SCREEN_COPY.detail;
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
