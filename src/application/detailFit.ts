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
export const ELIG_BELOW = '아래에서 자격 확인';
/** 자격이 적힌 자리로 데려가는 값 — 「대학생 등」은 누가 더 되는지가 아래에 있다 */
export const eligJumps = (value: string): boolean => value === ELIG_BELOW || /대학생 등/.test(value);

const squash = (s: string): string => s.replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
/** 이름의 맨 바깥 괄호 묶음 속 말(안 닫힌 꼬리 묶음은 끝까지) */
function outerParens(name: string): string[] {
  const out: string[] = []; let depth = 0; let start = -1;
  for (let i = 0; i < name.length; i++) {
    const c = name[i];
    if (c === '(' || c === '（') { if (depth++ === 0) start = i + 1; }
    else if ((c === ')' || c === '）') && depth > 0 && --depth === 0) out.push(name.slice(start, i));
  }
  if (depth > 0) out.push(name.slice(start) + '(');   // 안 닫힌 꼬리 = 겹친 괄호처럼 다룬다
  return out;
}
/** 마감 줄에 이미 있는 말(~12/21(월)까지, 12/2(수) 18:00) */
const DUE_ONLY = /^\s*~?\s*\d{1,2}\s*[/.]\s*\d{1,2}|까지\s*\)?\s*$/;
/** 회사·기관 이름 꼴 — 주최 줄 몫 */
const ORG_ONLY = /주식회사|\(주\)|㈜|\(사\)|\(재\)|\(유\)|^[가-힣·\s]+\([A-Z]{2,6}\)\(?$/;   // 마지막 꼴 = 기관 이름(약칭), 한국토지주택공사(LH)
/** 제목에서 통째로 뗀 겹친 괄호 묶음 가운데 화면 어디에도 없는 말(마감·주최는 따로 보인다) */
function lostWords(shown: string, original: string, organizer?: string | null): string[] {
  const a = squash(shown); const org = squash(organizer ?? '');
  return outerParens(original).filter((w) => {
    const q = squash(w);
    if (!/[(（]/.test(w) || q.length < 2 || a.includes(q)) return false;   // 괄호가 겹친 묶음만(12/25 고침이 통째로 뗀 것). 한 겹 괄호를 떼는 건 앞서 정한 대로
    if (DUE_ONLY.test(w) || ORG_ONLY.test(w)) return false;
    return !(org && (org.includes(q) || q.includes(org)));
  });
}
/** 상세 부제 — 제목(titleNameFull)과 겹치면 생략(웹 10회차 r1: 부제가 제목을 그대로 반복). 겹침 = 한쪽이 다른 쪽을 품음.
 *  다만 제목에서 뗀 괄호 속 말이 사업 이름처럼 화면에 다시 안 나오는 말이면 원래 이름을 남긴다(12/25 겹친 괄호 검수 r1, 태교 패키지) */
export function subtitleOf(shown: string, original: string, organizer?: string | null): string | null {
  const a = squash(shown); const b = squash(original);
  if (!b || a === b || a.includes(b)) return null;
  if (b.includes(a)) return lostWords(shown, original, organizer).length ? original : null;
  return original;
}

/** 원문 대상 줄 다듬기 — 뜻이 그대로인 것만 뗀다(12/25 정한 모양 자격 줄). 글머리·칸 이름·뒤꼬리·법 이름, 온통청년 칸 이름. 문장 가운데는 자르지 않는다 */
export function eligTrim(q: string, law = true): string {
  let s = q.replace(/\s+/g, ' ').trim();
  if (/^연령\s/.test(s) && / · /.test(s)) {   // 온통청년 꼴 「연령 19~39세 · 학력 제한없음 · 취업 미취업자」
    s = s.split(' · ').filter((x) => !/^(?:연령|학력|취업)\s+제한\s*없음$/.test(x.trim())).map((x) => x.trim().replace(/^(?:연령|취업)\s+/, '')).join(' · ');
  }
  for (let i = 0; i < 4; i++) {
    const before = s;
    s = s.replace(/^[\s■●○□▶▷◆◇•·*\-–]+/, '').replace(/^ㅇ\s+/, '');
    s = s.replace(/^(?:[가-하]\.|\d{1,2}[.)]|\(\d{1,2}\))\s*/, '');
    s = s.replace(/^(?:신청|지원|모집|참가|참여|응모|공모)\s*(?:대상|자격)(?:\s*[:：\-]\s*|\s+)/, '').replace(/^(?:대상|자격)\s*[:：\-]\s*/, '');
    if (s === before) break;
  }
  s = s.replace(/\s*(?:제외\s*대상|신청\s*시\s*요청하는\s*정보|※|접수\s*기간).*$/, '');
  if (!law) return s.replace(/\s{2,}/g, ' ').trim();
  s = s.replace(/\s*「[^」]{1,40}」\s*(?:시행령\s*)?(?:제\s*\d+\s*조(?:\s*의\s*\d+)?\s*(?:제\s*\d+\s*항)?\s*(?:제\s*\d+\s*호)?\s*)?에\s*(?:따른|따라|의한|의거한|의거)\s*/g, ' ');
  s = s.replace(/\s*「[^」]{1,40}」\s*의\s*/g, ' ');
  s = s.replace(/(?:^|\s)[가-힣]{2,20}법\s*(?:시행령\s*)?제\s*\d+\s*조(?:\s*제\s*\d+\s*항)?(?:\s*제\s*\d+\s*호)?에\s*(?:따른|의한)\s*/g, ' ');   // 낫표 없는 법 이름(중소기업기본법 제2조에 따른)
  return s.replace(/\s{2,}/g, ' ').trim();
}
const ELIG_ANY = /^(?:제한\s*없음|누구나|전체|무관)\.?$/;
const ELIG_NOTE = /아래|다음|참고|상이|문의|공고문|요건/;
const ELIG_END = /(?:기업|소상공인|사업자|창업자|법인|기관|단체|생|청년|주민|시민|누구나|국민|개인|팀|자|인|업체|조합|농가|청소년|아동)(?:\s*\([^()]{1,12}\))?(?:\s*등)?$/;
export const ELIG_LINE_MAX = 32;
/** 다듬은 원문 줄을 자격 값으로 쓸 수 있나 — 한국어, 32자 안, 안내문 아님, 대상 낱말로 끝남 */
export function eligLineOk(s: string): boolean {
  const ko = (s.match(/[가-힣]/g) ?? []).length; const en = (s.match(/[A-Za-z]/g) ?? []).length;
  return ko > 0 && en < ko && s.length <= ELIG_LINE_MAX && !ELIG_NOTE.test(s) && ELIG_END.test(s);
}
/** 자격 줄에서만 부르는 꼬리표 이름 — 창업자 꼬리표는 원문에 예비창업이 있으면 (예비)창업자, 없으면 사업자. 꼬리표 자료·입구 이름은 그대로 */
export function eligTagNames(tags: readonly string[], business: readonly string[] | null | undefined): string[] {
  const pre = (business ?? []).includes('예비창업');
  return tags.map((t) => (t === '창업자' ? (pre ? '(예비)창업자' : '사업자') : t));
}
export type InfoRow = { label: string; value: string; quote?: true };
/** 정보 행 — 마감(날짜 · D-day) · 자격(누구나 → 원문 짧은 줄 → 꼬리표 → 안내, 12/25 정한 모양) · 혜택 · 상금.
 *  eligSource = 원문 대상 줄(다듬기 전), tags = 자격 줄 이름으로 바꾼 꼬리표. 원문 줄이 값이면 quote 표시(바로가기 없음) */
export function infoRows(o: { deadlineText: string | null; ddayLabel: string | null; tags: readonly string[]; eligSource?: string | null; keepTags?: boolean; unsure?: boolean; prize?: string | null; gain?: readonly [string, string] | null }): InfoRow[] {
  const line = o.eligSource ? eligTrim(o.eligSource) : '';
  const tags = o.tags.filter((t) => t !== '신입생');   // 부르는 곳은 audienceOf(「대학생 등」)를 거친다 · §63 신입생은 입구 분류(파생) — 자격 줄엔 쓰지 않는다
  const elig: InfoRow = !o.keepTags && !o.unsure && ELIG_ANY.test(line)   // 확인 못 한 공고(unsure)는 「누구나」라 하지 않는다(eligConfirm) — 원문 줄 그대로는 보인다
    ? { label: DETAIL_ROW_LABELS.eligibility, value: '누구나' }
    : !o.keepTags && line && eligLineOk(line) && !(o.unsure && ELIG_ANY.test(line)) ? { label: DETAIL_ROW_LABELS.eligibility, value: line, quote: true }
    : { label: DETAIL_ROW_LABELS.eligibility, value: tags.length ? tags.join(' · ') : ELIG_FALLBACK };
  return [
    { label: DETAIL_ROW_LABELS.deadline, value: o.deadlineText ? (o.ddayLabel ? `${o.deadlineText} · ${o.ddayLabel}` : o.deadlineText) : '상시 모집' },
    elig,
    ...(o.gain ? [{ label: o.gain[0], value: o.gain[1] }] : []),   // 제목에서 뗀 돈 — 자격 바로 다음(12/25 정한 모양, parenSlots)
    ...(o.prize?.trim() ? [{ label: DETAIL_ROW_LABELS.prize, value: o.prize.trim() }] : []),   // 값 없는 상금 칸은 행을 숨긴다(웹 21회차 r1) — 자격 칸은 판정 문구라 그대로
  ];
}
/** 원문 줄을 자격 값으로 보였으면 아래 「누가 낼 수 있나요?」의 같은 첫 줄은 뺀다(같은 글 두 번 안 보임) */
export function dropShownLine(lines: readonly string[], shown: string | null): string[] {
  if (!shown || !lines.length) return [...lines];
  const a = squash(eligTrim(lines[0]!, false)); const b = squash(shown);   // 법 이름을 뗀 줄은 같은 줄이 아니다 — 아래에 원문 그대로 둔다(대전)
  return a && a === b ? lines.slice(1) : [...lines];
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
