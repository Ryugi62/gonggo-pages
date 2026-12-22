// SPEC §66 AC-66-19 — 모음 사이트 분류칸은 「제한 없음·일반인」인데 원문 자격은 제한이 있는 공고. 원문 자격을 믿는다. 순수.
import { youthOnly } from '@gonggokok/core';
import { parseConstraints, type Constraints } from './eligibility.ts';
import type { EligibilityTag } from './category.ts';

const HEAD = /^## .*(?:자격|대상|eligib)/i;
const NOT_WHO = /시상|수상|제외|유의|주의|우대|대상작|작품/;
/** 모든 나이를 부문으로 나눠 받는 글 · 제한이 없다고 말하는 글 */
const DIVISIONS = /일반부|성인부|성인\s*부문|일반$/;
const OPEN = /누구나|(?:제한|제약)\s*없|무관|불문|전\s*국민|일반인|직장인|많은\s*성인|anyone|open to all/i;
/** 「전공 제한 없음」「국적 무관」「대학생 누구나」는 그 칸 하나, 그 사람들 안의 누구나일 뿐이다 · 국내 거주는 제한으로 치지 않는다 */
const LOCAL_OPEN = /(?:전공|학년|학과|국적|성별|남녀|경력|학력|거주지?|국가|지역|인원)[^.\n]{0,10}?(?:(?:제한|제약)\s*없(?:음|이)?|무관|불문|관계\s*없이)|(?<=(?:청년|대학생|대학원생|휴학생|재학생|도민|시민)\s*)누구나|(?:대한민국|국내|한국)(?:\s*국내)?\s*거주자?/g;
/** 나이를 안 가린다고 적었으면 「누구나」가 맞다 */
const ANY_AGE = /(?:나이|연령)[^\n]{0,14}?(?:제한\s*없|무관|불문)/;
const GUARDIAN = /[^.\n]*(?:법정\s*대리인|보호자)[^.\n]*/g;
const UPPER_AGE = /(?:[~∼–-]|이상)\s*(?:만\s*)?\d{1,2}\s*세|\d{1,2}\s*세\s*(?:이하|미만)|\d0\s*대(?!\s*이상)/;
/** 나이 아래 끝뿐인 조건(만 14세 이상)은 「누구나」와 어긋나지 않는다 */
const MIN_ONLY = /(?:만\s*)?1\d\s*세\s*이상(?!\s*(?:만\s*)?\d)(?:\s*성인)?/g;
const HARD = /\d\s*세|\d0\s*대|남성|여성|거주|소재|도민|시민|재학|휴학|졸업|대학|청소년(?!과|\s*(?:활동|지도))|초등|중학|고등|청년|교사|선생님|노동자|종사자|국적/;

/** 공고 내용의 자격 묶음. 없으면 빈 목록 */
export function whoLines(lines: readonly string[]): string[] {
  const i = lines.findIndex((l) => HEAD.test(l) && !NOT_WHO.test(l));
  if (i < 0) return [];
  const end = lines.findIndex((l, k) => k > i && l.startsWith('## '));
  return lines.slice(i + 1, end < 0 ? undefined : end);
}

export interface BodyElig { eligibilityQuote: string | null; tags: EligibilityTag[]; constraints: Constraints }

/** 「누구나」로 분류됐지만 원문 자격이 제한적이면 원문 자격으로 바꾼 값, 아니면 null */
export function eligFromBody(l: { name: string; tags: readonly string[] }, lines: readonly string[]): BodyElig | null {
  if (!l.tags.includes('누구나')) return null;
  const who = whoLines(lines);
  const text = who.join('\n');
  if (!text || DIVISIONS.test(text) || ANY_AGE.test(text)) return null;
  const said = text.replace(GUARDIAN, '').replace(LOCAL_OPEN, '');
  if (!UPPER_AGE.test(said) && (OPEN.test(said) || !HARD.test(said.replace(MIN_ONLY, '')))) return null;
  let quote = '';
  for (const x of who) { if (quote && quote.length + x.length > 280) break; quote += (quote ? ' ' : '') + x; }
  const { minAge, maxAge } = parseConstraints(quote, '');
  // 읽어 낸 나이만 조건으로 쓴다 — 「대학생·창업가·종사자」처럼 여럿을 받는 글에서 하나만 골라 「안 맞음」이라 하지 않는다
  const constraints: Constraints = { minAge, maxAge, studentOnly: false, region: null, business: null, open: false };
  const t = text.replace(/대학생[^.,·()]{0,10}(?:제외|없음|불가)/g, '');
  const tags: EligibilityTag[] = [];
  if (/대학생|대학원생|대학\s*\(원\)\s*생|재학생|휴학생/.test(t)) tags.push('대학생');
  if (/청년/.test(t)) tags.push('청년');
  // 9~24세 청소년처럼 성인이 드는 나이면 「청소년」 낱말만 보고 대상 밖이라 하지 않게 인용을 비우고 나이로만 판정한다
  return { eligibilityQuote: youthOnly(l.name, quote) && (maxAge ?? 0) >= 19 ? null : quote, tags, constraints };
}
