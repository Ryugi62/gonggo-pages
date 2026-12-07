// AI 초안 맛보기(SPEC-AI초안맛보기) — 순수 규칙만. LLM 호출·키·fetch는 core 밖(서버)이 한다.
// 초안은 「본인 경험으로 바꿔 쓰는 뼈대 예시」로만 쓴다 — 제출용 완성 원고가 아니다(NO_GHOSTWRITING 유지).
// 위반이면 서버·판정이 준비 틀로 내려앉는다(허위 수상·수치·기관명 0이 성공 조건).
import type { Listing } from './listing.ts';
import type { PrepFrame } from './prepFrame.ts';
import { draftAllowed } from './aiUse.ts';

/** 개인 경험이 들어갈 자리 표식 — 프롬프트·검사·미리보기가 같은 글자를 쓴다 */
export const MY_EXPERIENCE = '[내 경험]';
/** 첫 항목 최소 글자 수(성공 조건) */
export const DRAFT_FIRST_MIN_CHARS = 200;
/** 맛보기 앞부분 글자 수 — 첫 항목 본문 앞 200자 */
export const DRAFT_PREVIEW_CHARS = 200;

export interface DraftSection { heading: string; body: string; }
export interface ParsedDraft { sections: DraftSection[]; ok: boolean; reasons: string[]; }

/** 초안이 근거로 삼을 수 있는 원문 — 프롬프트에 실제로 들어가는 칸과 같다(이름·주최·자격·평가 문장·주제) */
const sourceText = (l: Listing): string => [l.name, l.organizer, l.eligibilityQuote, l.judging, l.kit?.criteriaQuote, l.kit?.purposeQuote].filter(Boolean).join('\n');

/** 서버가 LLM에 보낼 글. 초안 금지 공고·평가항목 없음이면 빈 글(부르지 않는다 — 준비 틀로 내려앉음). */
export function draftPrompt(l: Listing, frame: PrepFrame): string {
  if (!draftAllowed(l) || !frame.criteria.length) return '';
  const excerpt = [
    `- 대회 이름: ${l.name}`,
    ...(l.organizer ? [`- 주최: ${l.organizer}`] : []),
    `- 평가항목: ${frame.criteria.map((c) => (c.weight !== null ? `${c.name}(${c.weight})` : c.name)).join(', ')}`,
    ...(l.eligibilityQuote ? [`- 자격: ${l.eligibilityQuote}`] : []),
    ...(frame.purpose.fromSource ? [`- 주제·목적: ${frame.purpose.text}`] : []),
  ];
  return [
    `아래 공고의 평가항목 순서대로, 본인 경험으로 바꿔 쓰는 뼈대 예시를 한국어로 써 주세요. 완성 원고가 아니라 뼈대 예시예요.`,
    '',
    '[공고 원문 발췌]',
    ...excerpt,
    '',
    '[규칙]',
    `- 원문에 없는 사실(수상·수치·기관명·날짜)을 지어내지 마세요. 개인 경험 자리는 ${MY_EXPERIENCE}로 비워 두세요.`,
    `- 첫 항목은 ${DRAFT_FIRST_MIN_CHARS}자 이상 쓰세요.`,
    '- 머리말은 아래 목차 그대로, 순서도 그대로 쓰세요(항목 이름을 바꾸거나 더하지 마세요).',
    '',
    '[목차]',
    ...frame.criteria.map((c) => `## ${c.name}`),
  ].join('\n');
}

const normHeading = (h: string): string => h.replace(/\*\*|__|`/g, '').replace(/^\s*\d+\s*[.)]\s*/, '').replace(/\s*[:：]\s*$/, '').replace(/\s*\(\s*\d+\s*(?:%|점)?\s*\)\s*$/, '').trim();

/** LLM 글 → 항목별 머리말·본문. 머리말 앞 인사말은 버린다. ok = 목차가 frame 평가항목 순서와 같고 항목마다 내용이 있고 첫 항목 ≥200자. */
export function parseDraft(text: string, frame: PrepFrame): ParsedDraft {
  const sections: DraftSection[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^#{1,4}\s+(.+?)\s*$/);
    if (m) sections.push({ heading: normHeading(m[1]), body: '' });
    else if (sections.length) { const s = sections[sections.length - 1]; s.body = s.body ? `${s.body}\n${line}` : line; }
  }
  for (const s of sections) s.body = s.body.trim();
  const reasons: string[] = [];
  const expected = frame.criteria.map((c) => normHeading(c.name));
  const seq = sections.map((s) => s.heading);
  if (!sections.length) reasons.push('머리말이 없어요');
  else if (seq.join('\u0000') !== expected.join('\u0000')) {
    const extra = seq.filter((h) => !expected.includes(h)), missing = expected.filter((h) => !seq.includes(h));
    if (extra.length) reasons.push(`목차에 없는 항목: ${extra.join(', ')}`);
    if (missing.length) reasons.push(`빠졌어요: ${missing.join(', ')}`);
    if (!extra.length && !missing.length) reasons.push('목차 순서가 달라요');
  }
  const empty = sections.filter((s) => !s.body).map((s) => s.heading);
  if (empty.length) reasons.push(`내용이 빈 항목: ${empty.join(', ')}`);
  if (sections.length && sections[0].body.length < DRAFT_FIRST_MIN_CHARS) reasons.push(`첫 항목이 ${DRAFT_FIRST_MIN_CHARS}자보다 짧아요`);
  return { sections, ok: !reasons.length, reasons };
}

const AWARD_RE = /최우수상|우수상|장려상|특별상|금상|은상|동상|대상(?=을|를|\s*수상)|수상|입상|당선|우승/g;
/** 기관명 꼴 — 접미(대학교·공사·재단·협회·연구소·은행·전자 …)가 붙은 이름과 ㈜·(주) 이름. 낱말 사전이 아니라 꼴이라 놓치는 이름이 있다(알려진 한계). */
const ORG_RE = /(?<![가-힣A-Za-z0-9])(?:㈜|\(주\)|주식회사)\s*[가-힣A-Za-z0-9]{2,}|[가-힣A-Za-z0-9]{2,}(?:주식회사|대학교|대학원|공사|공단|재단|협회|진흥원|연구원|연구소|위원회|은행|학회|전자|제약|건설|증권|카드|생명|화재|텔레콤|모터스)/g;
const NUMBER_PATTERNS: ReadonlyArray<{ kind: string; re: RegExp }> = [
  { kind: '연도', re: /(?:19|20)\d{2}\s*년/g },
  { kind: '금액', re: /\d+(?:\.\d+)?\s*(?:천만|백만|만|억|천)?\s*원/g },
  { kind: '퍼센트', re: /\d+(?:\.\d+)?\s*(?:%|퍼센트|프로)/g },
  { kind: '순위', re: /\d+\s*위|\d+\s*등(?!급|분|록|장)/g },
  { kind: '날짜', re: /\d{1,2}\s*월(?:\s*\d{1,2}\s*일)?/g },
];
const intsOf = (s: string): string[] => s.match(/\d+/g) ?? [];

/** 원문에 없는 숫자(연도·금액·%·순위·날짜)·수상 낱말·기관명 꼴. 「[내 경험]」과 원문에 있는 것은 허용. 빈 배열이면 통과. */
export function draftViolations(draft: Pick<ParsedDraft, 'sections'>, l: Listing): string[] {
  const src = sourceText(l).replace(/,/g, '');
  const srcNums = new Set(intsOf(src));
  // 원문이 「`26년」·「'26」처럼 두 자리로 쓴 해(24~29)를 네 자리로 풀어 쓴 것은 지어낸 연도가 아니다
  for (const m of src.matchAll(/(?<!\d)(2[4-9])\s*년|['`’‘]\s*(\d{2})(?!\d)/g)) srcNums.add(`20${m[1] ?? m[2]}`);
  const out: string[] = [];
  for (const sec of draft.sections) {
    const body = sec.body.split(MY_EXPERIENCE).join(' ').replace(/(\d),(?=\d{3})/g, '$1');
    for (const { kind, re } of NUMBER_PATTERNS) for (const m of body.matchAll(re)) if (intsOf(m[0]).some((n) => !srcNums.has(n))) out.push(`원문에 없는 ${kind}: ${m[0].trim()}`);
    for (const m of body.matchAll(AWARD_RE)) if (!src.includes(m[0])) out.push(`원문에 없는 수상 낱말: ${m[0]}`);
    for (const m of body.matchAll(ORG_RE)) if (!src.includes(m[0].replace(/^(?:㈜|\(주\)|주식회사)\s*/, '')) && !src.includes(m[0])) out.push(`원문에 없는 기관명: ${m[0]}`);
  }
  return [...new Set(out)];
}

/** 맛보기 앞부분 규칙 하나 — 첫 항목 본문의 앞 200자(표식 「[내 경험]」은 반쪽으로 끊지 않는다) + 말줄임. 구독 전 화면이 이 값만 보인다. */
export function draftPreview(d: Pick<ParsedDraft, 'sections'>): { heading: string; text: string; truncated: boolean } {
  const s = d.sections[0];
  if (!s) return { heading: '', text: '', truncated: false };
  if (s.body.length <= DRAFT_PREVIEW_CHARS) return { heading: s.heading, text: s.body, truncated: false };
  let cut = s.body.slice(0, DRAFT_PREVIEW_CHARS);
  const open = cut.lastIndexOf('[');
  if (open >= 0 && cut.indexOf(']', open) < 0) cut = cut.slice(0, open);
  return { heading: s.heading, text: `${cut.trimEnd()}…`, truncated: true };
}
