import type { Category, EligibilityTag } from './category.ts';
import type { Constraints } from './eligibility.ts';
import type { AiUseVerdict, Clause } from './clause.ts';
import type { DeadlineTrack } from './tracks.ts';

/** 공개 공고 — 공개 허용 필드만. 내부 판단·식별자 없음 */
export interface PublicListing {
  slug: string;
  name: string;
  category: Category;
  kind: string;
  deadline: string | null;
  deadlineTime: string | null;
  rolling: boolean;
  url: string;
  organizer: string | null;
  prize: string | null;
  eligibilityQuote: string | null;
  tags: EligibilityTag[];
  constraints: Constraints;
  /** 조항 판독 — 원문 인용만 */
  clauses: Clause[];
  aiUse: AiUseVerdict;
  /** 신청 방법과 제출 서류에 쓰는 글이 없는 온통청년 정책(§105) — 초안 대신 요건 검토. 있는 것만 붙는다 */
  formOnly?: boolean;
  /** 부문마다 마감이 다른 공고만(§70) — track = 지금 마감이 어느 부문 것인지. 자료 파일에는 없고 읽을 때 붙는다 */
  track?: string;
  tracks?: readonly DeadlineTrack[];
}

/** 원천 행(내부 목록 1줄). 여기 있는 대부분 필드는 공개 금지 */
export interface SourceRow {
  id?: string;
  name: string;
  kind: string;
  due: string;
  due_date: string | null;
  url: string;
  why?: string;
  note?: string;
  state: string;
  [k: string]: unknown;
}
