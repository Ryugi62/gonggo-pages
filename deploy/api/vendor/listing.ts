// 공고 — 웹 입구 공개 공고(PublicListing)와 같은 모양 + 공식 평가 문장·제출물 문장. 공개 허용 필드만.
import type { KitQuotes } from './judgingKit.ts';
import type { Welcome } from './welcome.ts';
export type Category = '공모전' | '해커톤' | '지원사업' | '대외활동' | '장학';
export type BusinessStatus = '없음' | '예비창업' | '사업자';
export type ClauseKind = 'ELIGIBILITY' | 'AI_USE' | 'ORIGINALITY_PLEDGE' | 'DUPLICATE_BENEFIT' | 'DUPLICATE_AWARD' | 'ONSITE' | 'TEAM' | 'BUSINESS_AGE';
export type AiUseVerdict = 'ALLOWED' | 'FORBIDDEN' | 'UNSTATED';

/** 공고 인용에서 읽은 자격 조건. null/false = 조건 없음(또는 못 읽음) */
export interface Constraints {
  minAge: number | null;
  maxAge: number | null;
  studentOnly: boolean;
  region: string | null;
  /** 여러 시도를 묶은 자격(「대구·경북 소재」) — 그 가운데 한 곳이면 된다. region과 같이 오지 않는다(12/27 #462c) */
  regions?: string[] | null;
  business: BusinessStatus[] | null;
  open: boolean;
  /** 원문 자격을 다 읽었는지 확신할 수 없음 — 「맞음」이라 하지 않는다(안 맞는 것은 그대로 안 맞음) */
  unsure?: boolean;
  /** 그 나라에 있는 사람만 받는 공고의 나라(한국어). 없으면 없음 */
  abroad?: string | null;
  /** 자격 글과 본문이 함께 받는다고 말하는 답(12/28 welcome.ts, 웹이 지을 때 채움) — 없으면 모름 */
  welcome?: Welcome[];
}

export interface ClauseQuote {
  kind: ClauseKind;
  quote: string;
}

export interface Listing {
  slug: string;
  name: string;
  category: Category;
  deadline: string | null;
  deadlineTime: string | null;
  rolling: boolean;
  url: string;
  organizer: string | null;
  prize: string | null;
  eligibilityQuote: string | null;
  constraints: Constraints;
  clauses: ClauseQuote[];
  aiUse: AiUseVerdict;
  /** 공식 평가 문장(공고 원문 요약) — 없으면 null */
  judging: string | null;
  /** 제출물 문장 — 없으면 null */
  deliverable: string | null;
  /** 원문(공고 내용·자격·심사)에 빌려 주는 말(융자·대출·이차보전·보증료…)이 있다 — 원문을 가진 쪽이 lendingText로 채운다(12/26). 없으면 모름 */
  lending?: boolean;
  /** 원문에서 읽은 상금(12/29) — 원문을 가진 웹 빌드가 cashFromLines로 채운다. 맞는 대회 고르기만 쓰고 화면의 상금 칸(prize)은 그대로다. 없으면 모름 */
  cash?: { won: number; kind: 'top' | 'total' | 'scale' };
  /** 원문의 신청 방법과 제출 서류에 쓰는 글(계획서·자기소개서…)이 없는 정책(12/28 온통청년). 원문을 가진 웹이 채운다. 없으면 모름 */
  formOnly?: boolean;
  /** 기업마당 사업수행기관 이름(주최가 빈 글만, 12/26 같은 이름 줄) — 목록 둘째 줄 누가(whoLine)의 재료. 원문 칸을 가진 웹 빌드가 채운다 */
  agency?: string;
  /** 채점표 인용(원문 평가 문장·주최 목적·심사위원) — 원문을 못 읽었으면 없음 */
  kit?: KitQuotes | null;
}

export const hasClause = (l: Listing, k: ClauseKind): boolean => l.clauses.some((c) => c.kind === k);

/** 오디션·캐스팅류 — 준비 틀이 맞지 않는 유형(웹 입구 topic.ts isAudition과 같은 규칙) */
const AUDITION_RE = /오디션|캐스팅|아역|배우\s*(?:모집|공개)|엑스트라|모델\s*(?:모집|공개|선발)|출연자\s*모집|시니어\s*모델|(?:가수|성우)\s*(?:공개\s*)?모집/;
/** 오디션으로 뽑는 장학생 모집은 장학금이다 — 찾기와 추천에 남긴다(12/28 빛의소리, Dream Next) */
const SCHOLAR_PICK = /장학생\s*(?:모집|선발)/;
export const isAudition = (l: Pick<Listing, 'name'>): boolean => AUDITION_RE.test(l.name) && !SCHOLAR_PICK.test(l.name);

const tokensOf = (name: string) =>
  new Set((name.replace(/제?\s*\d+\s*(?:회|차|기|년도?)/g, ' ').match(/[가-힣A-Za-z]{2,}/g) ?? []).map((t) => t.toLowerCase()));

/** 같은 대회: 마감이 같고 작은 쪽 제목 낱말(3개 이상)의 75% 이상이 겹침 */
export function isSameContest(a: Pick<Listing, 'name' | 'deadline'>, b: Pick<Listing, 'name' | 'deadline'>): boolean {
  if ((a.deadline ?? '') !== (b.deadline ?? '')) return false;
  const x = tokensOf(a.name), y = tokensOf(b.name);
  if (!x.size || !y.size) return false;
  let both = 0;
  for (const t of x) if (y.has(t)) both++;
  return Math.min(x.size, y.size) >= 3 && both / Math.min(x.size, y.size) >= 0.75;
}

/** 열린 공고: 상시이거나 마감 ≥ 오늘(YYYY-MM-DD 문자열 비교) */
export const isOpen = (l: Pick<Listing, 'rolling' | 'deadline'>, today: string): boolean => l.rolling || (l.deadline !== null && l.deadline >= today);

/** 마감까지 남은 날(오늘=0). 상시·날짜 없음 = null */
export function daysLeft(l: Pick<Listing, 'rolling' | 'deadline'>, today: string): number | null {
  if (l.rolling || !l.deadline) return null;
  const ms = Date.UTC(+l.deadline.slice(0, 4), +l.deadline.slice(5, 7) - 1, +l.deadline.slice(8, 10)) - Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  return Math.round(ms / 86400000);
}

/** 상금 문구에서 가장 큰 원 단위 금액(만원·억 읽음). 못 읽으면 0 */
export function prizeWon(prize: string | null): number {
  if (!prize) return 0;
  let best = 0;
  for (const m of prize.replace(/,/g, '').matchAll(/(\d+(?:\.\d+)?)\s*(억|천만|백만|만)?\s*원/g)) {
    const unit = { 억: 1e8, 천만: 1e7, 백만: 1e6, 만: 1e4 }[m[2] as '억' | '천만' | '백만' | '만'] ?? 1;
    best = Math.max(best, Number(m[1]) * unit);
  }
  return best;
}
