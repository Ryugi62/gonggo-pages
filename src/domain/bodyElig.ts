// SPEC §66 AC-66-19 — 모음 사이트 분류칸은 「제한 없음·일반인」인데 원문 자격은 제한이 있는 공고. 원문 자격을 믿는다. 순수.
import { youthOnly } from '@gonggokok/core';
import { parseConstraints, type Constraints } from './eligibility.ts';
import { EN_AUDIENCE } from './bodyExtract.ts';
import { eligQuoteShown } from './displayText.ts';
import type { EligibilityTag } from './category.ts';

const HEAD = /^## .*(?:자격|대상|eligib)/i;
const NOT_WHO = /시상|수상|제외|유의|주의|우대|대상작|작품/;
/** 모든 나이를 부문으로 나눠 받는 글 · 제한이 없다고 말하는 글 */
const DIVISIONS = /일반부|성인부|성인\s*부문|일반$/;
const OPEN = /누구나|(?:제한|제약)\s*없|무관|불문|전\s*국민|일반인|직장인|많은\s*성인|모든\s*사람|anyone|open to all/i;
/** 「전공 제한 없음」「국적 무관」「대학생 누구나」는 그 칸 하나, 그 사람들 안의 누구나일 뿐이다 · 국내 거주는 제한으로 치지 않는다 */
const LOCAL_OPEN = /(?:전공|학년|학과|국적|성별|남녀|경력|학력|거주지?|국가|지역|인원)[^.\n]{0,10}?(?:(?:제한|제약)\s*없(?:음|이)?|무관|불문|관계\s*없이)|(?<=(?:청년|대학생|대학원생|휴학생|재학생|도민|시민)\s*)누구나|(?:대한민국|국내|한국)(?:\s*국내)?(?:\s*[·,/]\s*외)?\s*거주자?/g;
/** 나이를 안 가린다고 적었으면 「누구나」가 맞다 */
const ANY_AGE = /(?:나이|연령)[^\n]{0,14}?(?:제한\s*없|무관|불문)/;
const GUARDIAN = /[^.\n]*(?:법정\s*대리인|보호자)[^.\n]*/g;
const UPPER_AGE = /\d\s*(?:세\s*이상\s*(?:부터\s*)?[~∼–-]?|세?\s*[~∼–-])\s*(?:만\s*)?\d{1,2}\s*세|\d{1,2}\s*세\s*(?:이하|미만)|\d\s*세\s*부터\s*(?:만\s*)?\d{1,2}\s*세|\d0\s*대(?!\s*이상)/; // 「- 만 19세 이상」의 글머리표는 범위가 아니다
/** 나이 아래 끝뿐인 조건(만 14세 이상)은 「누구나」와 어긋나지 않는다 */
const MIN_ONLY = /(?:만\s*)?1\d\s*세\s*이상(?!\s*(?:만\s*)?\d)(?:\s*성인)?/g;
/** 「누구나」라고 적었어도 겪은 일·등록으로 가리는 조건 */
const STRONG = /(?:임신|육아|양육)\s*(?:또는|및|·|중|경험)|장애인복지법|등록\s*장애인|개인전\s*(?:또는|및|·)\s*단체전|활동\s*중인\s*(?:작가|예술인)/;
const HARD = /\d\s*세|\d0\s*대|남성|여성|거주|소재|도민|시민|재학|휴학|졸업|대학|청소년(?!과|\s*(?:활동|지도))|초등|중학|고등|청년|교사|선생님|노동자|종사자|국적/;

/** 기업마당 사업개요는 「목적 / ☞ 지원대상 / ☞ 지원내용」 틀이라 둘째 줄이 지원대상이다(이름표가 없어 자격 묶음으로 못 잡던 것, 12/25 검수: 부산 10차 자금지원이 창업자로만 나옴).
 *  둘째 줄이 돈·지원 내용이면 대상 줄이 아니다 */
export function bizinfoWho(url: string, lines: readonly string[]): string[] {
  if (!/^https:\/\/www\.bizinfo\.go\.kr\//.test(url) || lines.length < 3 || lines.some((l) => l.startsWith('## '))) return [];
  const who = lines[1]!.trim();
  if (who.length < 4 || who.length > 200 || /\d\s*(?:[만천백억]\s*)*원|지원\s*$|^(?:지원|사업)\s*내용|^(?:본|이)\s*(?:공고|사업)[은는이]/.test(who)) return []; // 「본 공고는 …을 위한 것으로」는 공고 설명
  return [who];
}

/** 공고 내용의 자격 묶음. 없으면 빈 목록 */
export function whoLines(lines: readonly string[]): string[] {
  const i = lines.findIndex((l) => HEAD.test(l) && !NOT_WHO.test(l));
  if (i < 0) return [];
  const end = lines.findIndex((l, k) => k > i && l.startsWith('## '));
  return lines.slice(i + 1, end < 0 ? undefined : end);
}

export interface BodyElig { eligibilityQuote: string | null; tags: EligibilityTag[]; constraints?: Constraints }

type Src = { name: string; tags: readonly string[]; eligibilityQuote?: string | null };
/** §102 온통청년 자격 칸(「학력 …」이 든 꼴)은 값 여럿을 쉼표로만 잇는다 — 쉼표 뒤를 한 칸 띄운다. 천 단위 쉼표와 말줄임 앞은 둔다 */
export const spacePolicyCommas = (q: string): string => (/(?:^|· )학력 \S/.test(q) ? q.replace(/,(?=[^\s\d…])|(?<=\D),(?=\d)/g, ', ') : q);
/** 기계가 적은 자격 칸 — 「연령 0~99999」는 나이를 안 가린다는 저장값, 「Unstop 필터」는 우리 수집기 이름표다(12/23 채점: 41쪽) */
export function tidyElig(q: string | null): string | null {
  if (!q) return q;
  const t = q.replace(/^Unstop\s*필터\s*/, 'Eligibility: ').replace(/(^|·\s*)연령\s*0\s*~\s*9{3,}\s*(?:세)?\s*(?:·\s*|$)/g, '$1').replace(/(^|·\s*)연령\s*(\d{1,2})\s*~\s*9{3,}/g, '$1연령 $2세 이상').replace(/(^|·\s*)연령\s*(\d{1,3})\s*~\s*(\d{1,3})(?!\d|\s*세)/g, '$1연령 $2~$3세').replace(/\s*·\s*$/, '').trim();
  return spacePolicyCommas(t) || null;
}
/** 위비티 메뉴 글자를 자격 칸으로 잘못 읽은 것 */
export const isMenuElig = (q: string): boolean => /^응모대상 전체(?:\s*누구나 참여)?$/.test(q.trim());
/** 청년정책 칸(「연령 19~39세 · 학력 제한없음 · 도내 중독자 및 가족」)에서 제한 없는 칸을 빼고 남는 조건 */
const policyLeft = (q: string): string => q.split(/\s*·\s*/).filter((x) => !/^(?:연령|학력|취업|전공|소득|혼인)\s*(?:제한\s*없음|무관)$/.test(x)).join(' · ');

/** 대학생 말고도 받는 사람들 — 있으면 자격을 「대학생」 하나로 줄여 말하지 않는다 */
const OTHERS = /직장인|전문가\s*부문|취업\s*준비생|취준생|미취업|구직자|졸업(?:생|자|\s*후)(?!\s*(?:제외|불가))|일반인|일반부|창업가|종사자|프리랜서|(?:^|[,·/]\s*|및\s*|또는\s*|후기\s*|연령대\s*)청소년(?=\s*(?:$|[,·/.(]|및|또는|누구나))(?!\s*,\s*상담)|고등학생|(?:및|또는|[·,/]|과|와|,)\s*[^,.\n]{0,10}(?:시민|도민|군민|구민|주민|거주자)|(?:시민|도민|군민|구민|주민|거주자)\s*(?:및|또는|[·,/])|(?:^|\n)\s*\S{0,10}(?:도민|시민|군민|구민)\s+\S{0,4}\s*대학/;
const NOT_OTHERS = /(?:일반인|직장인|고등학생|졸업(?:생|자)|청소년)[^.,·()\n]{0,8}(?:제외|불가|없음|외\s)|졸업\s*예정자?|[^\s,·]{0,6}(?:구민|시민|도민|군민|주민|거주자)[^,.·\n]{0,10}우대|중\s*[^\s,.]{0,6}\s*거주자[^.\n]{0,24}|(?:제외|불가)\s*[:：][^\n]*/g;
/** 영어 원문·분류칸이 대학생 말고도 받는 말 */
const OTHERS_EN = /\b(?:freshers?|professionals?|recent (?:\w+ )?graduates?|(?:fresh|early-career|job) \w+|school(?:,| and| &| students?)|high[- ]school(?:ers)?|alumni|anyone|everyone|diploma|developers|founders|entrepreneurs)\b|\bages?\s*1[0-6]\s*\+(?!.*college)/i;
/** 「Working professionals are not eligible」「No prior professional experience」 */
const NOT_OTHERS_EN = /[^.;]*\b(?:not eligible|not allowed|no prior|no advanced|do not need|excluded)\b[^.;]*/gi;
export const alsoOthers = (q: string | null | undefined): boolean => !!q && (/[가-힣]/.test(q) ? OTHERS.test(q.replace(NOT_OTHERS, '')) : OTHERS_EN.test(q.replace(NOT_OTHERS_EN, '')));
const ALL_EN = /\bopen to (?:everyone|anyone|all(?:\s+individuals)?)\s*(?:[.;(,]|aged|$)|^everyone\s*[.,]/i;
const COLLEGE_EN = /Undergraduate|Postgraduate|Engineering|Management|Arts|Commerce|Law|Medical/i;
/** 화면에 적는 대상 — 원문이 대학생 말고도 받으면 「대학생 등」 */
export const audienceOf = (l: { tags: readonly string[]; eligibilityQuote: string | null; constraints?: { abroad?: string | null; unsure?: boolean } }): string[] =>
  l.constraints?.abroad ? [l.constraints.abroad]
    : l.tags.filter((t) => t !== '신입생' && !(l.constraints?.unsure && (t === '누구나' || t === '대학생'))).map((t) => (t === '대학생' && !l.tags.includes('누구나') && alsoOthers(l.eligibilityQuote) ? '대학생 등' : t));
/** 목록 행에 적는 대상 — 「신입생」은 대학생 공고에 딸린 말이라 대학생이 화면에 남을 때만 붙인다(§67 AC-67-7) */
export const listTargets = (l: Parameters<typeof audienceOf>[0]): string[] => {
  const seen = audienceOf(l);
  return l.tags.includes('신입생') && seen.some((t) => t === '대학생' || t === '대학생 등') ? [...seen, '신입생'] : seen;
};

const brief = (who: readonly string[]): string => { let q = ''; for (const x of who) { if (q && q.length + x.length > 280) break; q += (q ? ' ' : '') + x; } return q; };
const only = (c: Partial<Constraints>): Constraints => ({ minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false, ...c });

/** §117 본문 줄에 이름표째 든 자격 — 「[1] 모집대상: …」 「Eligibility: …」. 묶음 제목(## )은 화면이 통째로 옮기니 여기서 안 본다. 사람을 말하지 않는 줄(팀 크기, 미정)은 자격이 아니다 */
const SAID_LINE = /^[^\p{L}\p{N}]*(?:\d{1,2}[.)\]]\s*)?(?:(?:참가|참여|지원|신청|응모|모집)\s*(?:자격|대상)|Eligibility(?:\s+Criteria)?)\s*[:：]\s*(\S.*)$/iu;
const SAID_KO = /대학|재학|휴학|누구나|\d\s*세|학생|기업|업자|업체|소상공인|주민|시민|국민|작가|장애인|청년|청소년|성인|단체|기관|학교|(?:한|인|는|은|있는|싶은)\s*(?:분|자|사람)(?![가-힣])/;
export function labelWho(lines: readonly string[]): string[] {
  for (const l of lines) {
    const v = l.startsWith('## ') ? null : SAID_LINE.exec(l)?.[1]?.trim();
    if (v && v.length <= 300 && (/[가-힣]/.test(v) ? SAID_KO.test(v) : EN_AUDIENCE.test(v))) return [v];
  }
  return [];
}

/** 자격 칸이 분류와 같은 말뿐인데 원문에 더 말한 자격이 있으면 그 줄, 아니면 null */
export function saidQuote(l: { tags: readonly string[]; eligibilityQuote: string | null; clauses: { kind: string; quote: string }[] }, said: readonly string[] = []): string | null {
  if (!said.length || eligQuoteShown(l) || !/대학|재학|휴학|누구나|\d\s*세|학생|기업|업자|주민|시민|국민|작가|이용자|장애인|청년|청소년/.test(said[0]!) || /\d\s*만\s*원/.test(said[0]!)) return null;
  const q = brief(said);
  return eligQuoteShown({ tags: l.tags, clauses: [], eligibilityQuote: q }) ? q : null;
}

/** 「누구나」로 분류됐지만 원문 자격이 제한적이면 원문 자격으로 바꾼 값, 아니면 null. said = 싣지 못한 묶음까지 본 원문 자격(whoSaid) */
export function eligFromBody(l: Src, lines: readonly string[], said: readonly string[] = []): BodyElig | null {
  const quote0 = l.eligibilityQuote ?? '';
  if (/^Eligibility:/i.test(quote0)) { // 모음 사이트 분류칸(「Eligibility: All」)보다 원문의 자격 문장이 먼저다
    const text = said.join(' ');
    const once = brief(said).replace(/^Eligibility\s*:\s*/i, '').split(/(?<=[.!?])\s+/);
    const enQuote = once.filter((s, i) => !once.slice(0, i).some((x) => x.length >= 20 && s.includes(x.slice(0, 40)))).join(' '); // 분류칸(「Eligibility: All」)과 헷갈리지 않게
    const onlySchool = /School Students/i.test(quote0) && !COLLEGE_EN.test(quote0);
    if (!EN_AUDIENCE.test(text)) return onlySchool && l.tags.includes('대학생') ? { eligibilityQuote: quote0, tags: l.tags.filter((t) => t !== '대학생' && t !== '신입생') as EligibilityTag[] } : null;
    const college = /\b(?:college|universit(?:y|ies)|under-?graduates?|post-?graduates?|B\.?\s?Tech|MBA|UG|PG)\b/i.test(text) && /\b(?:students?|under-?graduates?|post-?graduates?|enrolled)\b/i.test(text);
    const tags = l.tags.filter((t) => t !== '신입생' && !(onlySchool && t === '대학생')) as EligibilityTag[];
    if (ALL_EN.test(text) && !college) return { eligibilityQuote: enQuote, tags: [...new Set([...tags.filter((t) => t !== '대학생'), '누구나'])] as EligibilityTag[] };
    if (college && !tags.includes('대학생') && !/\b(?:anyone|everyone)\b/i.test(text)) tags.push('대학생');
    return { eligibilityQuote: enQuote, tags };
  }
  if (l.tags.includes('누구나') && quote0 && !/[가-힣]/.test(quote0) && /\bstudents only\b|\bages\s*\d+\s*(?:to|-|–)\s*\d+/i.test(quote0)) return { eligibilityQuote: quote0, tags: l.tags.filter((t) => t !== '누구나' && t !== '신입생') as EligibilityTag[] }; // 「Students only」
  if (l.tags.includes('청년')) { // 제목의 「청년」이 자격이 된 공고 — 원문은 「전 국민」
    const who = whoLines(lines).length ? whoLines(lines) : said, t = who.join('\n');
    if (/전\s*국민/.test(t) && !/청년|\d\s*세/.test(t)) return { eligibilityQuote: brief(who), tags: ['누구나'], constraints: only({ open: true }) };
  }
  if (l.tags.includes('대학생') && !l.tags.includes('누구나') && !l.tags.includes('창업자') && quote0.length < 30 && !alsoOthers(quote0)) { // 「대학생」 칸뿐인데 원문은 졸업생·시민도 받는다
    const who = whoLines(lines).length ? whoLines(lines) : said;
    if (!alsoOthers(who.join('\n')) || !/대학생|대학\s*\(원\)\s*생|대학원생|대학교?\s*재학/.test(who.join('\n'))) return null; // 부문별로 나뉜 글에서 한 부문만 옮기지 않는다
    const { minAge, maxAge } = parseConstraints(brief(who), '');
    return { eligibilityQuote: brief(who), tags: l.tags.filter((t) => t !== '신입생') as EligibilityTag[], constraints: only({ minAge, maxAge }) };
  }
  if (!l.tags.includes('누구나')) return null;
  const strict = lines.concat(said).find((x) => /장애인복지법|등록\s*장애인/.test(x));
  if (strict && /장애인/.test(l.name) && !/인식|이해/.test(l.name)) return { eligibilityQuote: strict, tags: [], constraints: only({}) };
  if (/(?:^|· )(?:연령|학력|취업) /.test(quote0)) { // 청년정책 칸
    const left = policyLeft(quote0);
    const age = /연령 (\d{1,3})(?:~(\d{1,3})세|세 이상)/.exec(left);
    if (!left) return null;
    // 아이 나이(「1~6세」)는 신청하는 사람의 나이가 아니라 판정에 쓰지 않는다
    return { eligibilityQuote: quote0, tags: l.tags.filter((t) => t !== '누구나') as EligibilityTag[], constraints: only(age && Number(age[1]) >= 13 ? { minAge: Number(age[1]), maxAge: age[2] ? Number(age[2]) : null } : {}) };
  }
  if (UPPER_AGE.test(quote0) && !whoLines(lines).length && !said.length) said = [quote0]; // 자격 칸에만 나이가 적힌 공고(「만 14세 ~ 26세」)
  const who = said.length && UPPER_AGE.test(said.join('\n')) && !UPPER_AGE.test(whoLines(lines).join('\n')) ? said : whoLines(lines).length ? whoLines(lines) : said;
  const text = who.join('\n');
  if (!text || DIVISIONS.test(text) || ANY_AGE.test(text)) return null;
  const plain = text.replace(GUARDIAN, '').replace(LOCAL_OPEN, '');
  if (!UPPER_AGE.test(plain) && !STRONG.test(plain) && (OPEN.test(plain) || !HARD.test(plain.replace(MIN_ONLY, '')))) return null;
  const quote = brief(who);
  const { minAge, maxAge } = parseConstraints(quote, '');
  // 읽어 낸 나이만 조건으로 쓴다 — 「대학생·창업가·종사자」처럼 여럿을 받는 글에서 하나만 골라 「안 맞음」이라 하지 않는다
  const constraints: Constraints = { minAge, maxAge, studentOnly: false, region: null, business: null, open: false };
  const t = text.replace(/대학생[^.,·()]{0,10}(?:제외|없음|불가)/g, '');
  const tags: EligibilityTag[] = [];
  if (/대학생|대학원생|대학\s*\(원\)\s*생|재학생|휴학생/.test(t)) tags.push('대학생');
  if (/청년(?!\s*(?:빈곤|문제|정책|세대))/.test(t)) tags.push('청년');
  // 9~24세 청소년처럼 성인이 드는 나이면 「청소년」 낱말만 보고 대상 밖이라 하지 않게 인용을 비우고 나이로만 판정한다
  return { eligibilityQuote: youthOnly(l.name, quote) && (maxAge ?? 0) >= 19 ? null : quote, tags, constraints };
}
