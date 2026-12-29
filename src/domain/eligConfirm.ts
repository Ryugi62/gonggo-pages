// SPEC §67 — 「누구나」「대학생」은 원문의 자격 문장이 그 말뿐일 때만 쓴다. 순수.
// 제한하는 말을 찾아 거르는 대신(놓치면 틀린 단정이 된다), 아는 말을 모두 지우고 남는 글자가 없을 때만 확인된 것으로 친다.
import type { EligibilityTag } from './category.ts';
import type { Constraints } from './eligibility.ts';

export interface Confirmed { eligibilityQuote: string | null; tags: EligibilityTag[]; constraints: Constraints }
type Src = { name: string; tags: readonly EligibilityTag[]; eligibilityQuote: string | null; constraints: Constraints };

const CLASS_WORD = /대상\s*제한\s*없음|제한\s*없음\s*\(누구나\)|제한\s*없음|동\s*연령대\s*청소년|대학\s*\(원\)\s*생|누구나|일반인|직장인|대학원생|대학생|청소년|고등학생|중학생|초등학생|어린이|유아|외국인|전국민|기업|전체|기타|학력|취업|전공|무관/g;
/** 모음 사이트의 분류칸 — 원문의 문장이 아니다(「대상 제한 없음」「대학생, 일반인」「Eligibility: Undergraduate, Law」) */
export const isClassCell = (q: string): boolean => /^Eligibility:/i.test(q) || !q.replace(CLASS_WORD, '').replace(/[^\p{L}\p{N}]/gu, '');

/** 자격 줄이 사람(또는 낼 수 있는 곳)을 말하는가 — 「3개 분야 중 택1, 포스팅, 카드뉴스」처럼 활동 고르기뿐인 자격 칸은 분류칸을 대신하지 않는다(12/25 툴디 서포터즈) */
const PERSON = /대학|학생|재학|휴학|졸업|누구|\d\s*(?:세|살)|\d0\s*대|2030|MZ|기업|업자|업체|업소|업종|기관|법인|주민|시민|국민|도민|군민|구민|거주|소재|작가|배우|가수|교사|선생|의사|간호사|환자|가족|회원|이용자|운영자|크리에이터|인플루언서|장애|청년|청소년|아동|어린이|유아|유치부|초등|중등|고등|성인|연령|나이|성별|학력|전공|국적|경력|자격증|무관|제한|없음|개인|단체|사람|(?:하신|하는|있는|있으신|없는|한|된|싶은|많은|가능한)\s*(?:분|자)|[A-Za-z]{4,}\s+[A-Za-z]{2,}/;
/** 사람을 가리는 말 — 지우는 말 속에 섞여 있으면 지우지 않는다 */
const NARROW = /교사|교원|선생|재학|재직|거주|소재|\d\s*세|학년|시민|도민|군민|구민|주민|회원|고객|작가|문인|등단|미등단|신인|보유|소지|경험|경력|전공자|종사|임직원|가족|부모|환자|장애|여성|남성|청년|노인|어르신|시니어|외국인|유학생|농업|어업|상인|기업|사업자|단체\s*소속|이용자|구독자|팔로|졸업/;
const strip = (re: RegExp) => (s: string) => s.replace(re, (m) => (NARROW.test(m) ? m : ' '));
const BLANKET = /(?:(?:국적|나이|연령|성별|남녀|학력|전공|경력|경험|지역|거주지|학과|학년|학교|직업|소속|자격|대상|참가|응모|인원)\s*(?:[·,/、및와과]|또는)?\s*)+(?:에|에는|은|는|의|등)?\s*(?:상관|관계|제한|제약|구분)?\s*(?:이|을|를)?\s*(?:없(?:음|이|습니다|어요)|무관|불문|두지\s*않(?:음|습니다))/g;
const COMMON: ((s: string) => string)[] = [
  (s) => s.replace(BLANKET, ' '),
  strip(/[^.,()\n]{0,30}?(?:에|을|를|이|가)\s*(?:관심(?:이|과\s*열정이)?\s*(?:있는|많은|있으신)|관심\s*있는|좋아하는|사랑하는)\s*/g),
  (s) => s.replace(/(?:참가|참여|응모|지원|신청|공모|모집|접수)\s*(?:자격|대상|조건|단위|형태|인원)|자격\s*(?:조건|요건)?|대상(?!\s*제한)/g, ' '),
  (s) => s.replace(/1\s*인\s*(?:\(팀\))?\s*(?:당\s*)?(?:최대\s*)?\d\s*(?:작품|편|점|곡)/g, ' '),
  (s) => s.replace(/\(?\s*(?:1|한)\s*(?:인|명)\s*(?:또는|혹은|이상|팀)?\s*\)?|(?:팀|단체)?\s*(?:당|별)?\s*(?:최대|최소)?\s*\d{1,2}\s*(?:~|-|–|∼)?\s*\d{0,2}\s*(?:인|명)\s*(?:이내|이하|이상|까지|구성|팀|1팀)*/g, ' '),
  (s) => s.replace(/국내\s*[·,/]?\s*외|내\s*[·,/]?\s*외국인|(?:대한민국|국내|한국)(?:에)?\s*거주(?:자|하는)?|대한민국|우리나라|전\s*국민|국민|전국|국내/g, ' '),
  (s) => s.replace(/개인|단독|팀원?|단체|그룹|대표자?|포함|구성|최대|이내|이하|공동|혼자|각각|중복/g, ' '),
  (s) => s.replace(/(?:참가|참여|응모|지원|신청|출품|도전|제출|접수)?\s*(?:이|가|은|는|도)?\s*(?:가능(?:합니다|해요|함)?|할\s*수\s*있(?:습니다|어요|음|는)|환영(?:합니다|해요)?|하(?:세요|실\s*수\s*있습니다))/g, ' '),
  (s) => s.replace(/참가|참여|응모|지원|신청|출품|모두|모든|누구든지?|이라면|이면|라면|사람|분들?|또는|혹은|및|그리고|등(?![단])|으로|로서|로|이나|나(?=\s|$)|이며|이고|입니다|이에요|제한\s*없(?:음|이)|제한/g, ' '),
  (s) => s.replace(/(^|\s)(?:은|는|이|가|을|를|의|에|와|과|도|만|임|함|시)(?=\s|$)/g, ' '),
];
const OPEN_WORD = /누구나|누구든|(?:전|대한민국|모든|우리나라)\s*국민|국민\s*(?:누구|이면|$)|모든\s*(?:분|사람)/;
/** 「제한 없음」 — 「연령 제한 없음」처럼 한두 칸만 말한 것은 아니다. 세 칸 이상(나이·성별·국적)이면 누구나로 읽는다 */
const noLimit = (e: string): boolean => /^(?:\s*(?:참가|응모|지원)?\s*(?:자격|대상))?\s*[:：]?\s*제한\s*없음/m.test(e) || [...e.matchAll(BLANKET)].some((m) => new Set(m[0].match(/국적|나이|연령|성별|남녀|학력|전공|경력|지역|직업/g) ?? []).size >= 3);
const COLLEGE = /대학원생|대학\s*\(\s*원\s*\)\s*(?:생|재학생|휴학생)|대학생|(?:대학교?|대학원|전문대(?:학)?)\s*(?:\(원\))?\s*(?:재\s*[·,/]?\s*휴학생|재학생|휴학생|재학\s*중인\s*(?:학생|자|분|사람)?|에\s*재학\s*중인\s*(?:학생|자|분|사람)?)|재\s*[·,/]\s*휴학생|재학생|휴학생|학부생|석\s*[·,/]?\s*박사(?:과정)?생?/g;
const COLLEGE_SAFE = /[24]\s*년제|일반대학|전문대학?|대학교?|대학원|대학|\(\s*원\s*\)|휴학\s*(?:중인|생)?|재학\s*(?:중인|생)?|학생|졸업\s*(?:예정|유예)\s*(?:자|생)?|전\s*학년/g;
/** 대학생 말고도 받는 사람들 — 있으면 화면이 「대학생 등」으로 적는다(audienceOf) */
const ALSO = /일반인|직장인|청소년|고등학생|중학생|취업\s*준비생|취준생|졸업생/g;
/** 사람이 아니라 내는 방식·일정을 말하는 줄, 더 받는 사람을 보태는 줄(「임직원도 응모 가능」) — 자격을 좁히지 않는다 */
const HOW_LINE = /^[^\p{L}\p{N}]*(?:개인|팀(?:으로|당|\s)|1인|한\s*팀|동일|중복|분야별|출품|작품|참가\s*(?:형태|단위)|응모\s*(?:형태|단위|편수)|심사|시상|발표|결과|접수|제출|활동\s*기간|모집\s*인원|선발|참가비|자유롭게)/u;
const ALSO_LINE = /도\s*(?:직접\s*)?(?:응모|참여|참가|지원|신청)\s*(?:가능|할\s*수\s*있)/;
const LIMITS = /불가능|참가\s*불가|참여\s*불가|지원\s*불가|응모\s*불가|제외|한함|한정|에\s*한해|필수|만\s*(?:가능|참가|참여|지원|신청)|동의|자격/;
const who = (e: string): string => e.split('\n').filter((l, i) => !(i > 0 && (HOW_LINE.test(l) && !NARROW.test(l) || ALSO_LINE.test(l)) && !LIMITS.test(l))).join('\n');
const rest = (s: string): string => COMMON.reduce((t, f) => f(t), s).replace(/[^\p{L}\p{N}]/gu, '');
/** 이름에 사람을 가리는 말이 있으면 「누구나」라 하지 않는다 */
const NAME_NARROW = /직장인|교사|선생|교원|교직원|청소년|대학생|대학\s*\(원\)|대학원|재학생|어린이|초등|중등|고등|중학|고교|여성|시민|도민|군민|구민|주민|임직원|회원|신인|신춘|등단|장애인|환자|가족|부부|부모|엄마|장병|군인|노인|어르신|시니어|외국인|유학생|농업인|소상공인|예술인|작가|청년|신입생|졸업/;

/** 「선생님 누구나」 — 그 사람들 안의 누구나 */
const GROUP_ANYONE = /(?:대학생|학생|작가|시민|도민|군민|구민|주민|청년|교사|선생님|직장인|회원|고객|청소년|어린이)\s*(?:이라면|이면|은|는)?\s*누구나/;
/** 원문의 자격 문장이 「누구나」를 말하고 다른 조건이 하나도 남지 않는다 */
export const saysAnyone = (raw: string, name = '', e = who(raw)): boolean =>
  (OPEN_WORD.test(e) || noLimit(e)) && !NAME_NARROW.test(name) && !GROUP_ANYONE.test(e)
  && !rest(e.replace(/누구나|누구든지?/g, ' ').replace(/일반인/.test(e) ? new RegExp(`${ALSO.source}|대학원생|대학생`, 'g') : /$^/, ' '));
/** 원문의 자격 문장이 대학생을 말하고 학교·전공·학년·지역 같은 조건이 하나도 남지 않는다 */
export const saysCollege = (raw: string, name = '', e = who(raw)): boolean =>
  !/신인|등단/.test(name) && new RegExp(COLLEGE.source).test(e) && !/제외|불가|한함|한정|만\s*(?:가능|참가|지원|신청)/.test(e)
  && !rest(e.replace(COLLEGE, ' ').replace(COLLEGE_SAFE, ' ').replace(ALSO, ' ').replace(/누구나|누구든지?/g, ' '));

const PEOPLE = 'students?|colleges?|universit(?:y|ies)|institut(?:es?|ions?)|schools?|campus(?:es)?|undergraduates?|postgraduates?|graduates?|participants?|everyone|anyone|individuals?|professionals?|developers?|designers?|founders?|entrepreneurs?|enthusiasts?|builders?|chapters?|teams?|residents?|citizens?|contributors?|freshers?|people|innovators?|learners?|open|companies|startups?';
const LAND: [string, string][] = [['인도', 'India'], ['미국', 'US|USA|U\\.S\\.|United States'], ['캐나다', 'Canada'], ['영국', 'UK|United Kingdom'], ['호주', 'Australia'], ['싱가포르', 'Singapore'], ['파키스탄', 'Pakistan'], ['방글라데시', 'Bangladesh'], ['네팔', 'Nepal'], ['스리랑카', 'Sri Lanka'], ['나이지리아', 'Nigeria'], ['케냐', 'Kenya'], ['말레이시아', 'Malaysia'], ['인도네시아', 'Indonesia'], ['필리핀', 'Philippines'], ['독일', 'Germany'], ['프랑스', 'France']];
const WORLD = /world-?wide|\bglobal(?:ly)?\b|\binternational(?:ly)?\b|any country|all countries|around the world|across the world|outside (?:of )?india|\babroad\b|overseas|other countries|any nationality|foreign/i;
/** 영어 원문이 한 나라 사람만 받으면 그 나라와 그 말을 한 문장. 나라가 둘 이상이거나 다른 나라도 받는 말이 있으면 null — 확실할 때만 말한다 */
export function landOf(evidence: readonly string[]): { land: string; said: string } | null {
  if (WORLD.test(evidence.join('\n'))) return null;
  const says = evidence.flatMap((l) => l.split(/(?<=[.!?])\s+/)).flatMap((x) => LAND.filter(([, en]) =>
    new RegExp(`\\b(?:${PEOPLE})\\b[^.\\n]{0,90}\\b(?:across|in|from|within|throughout|of|all over|based in|pan)[\\s-]+(?:the\\s+)?(?:whole of\\s+)?(?:${en})(?![\\w'’])`, en.length > 6 || en === 'India' ? 'i' : '').test(x)
    || new RegExp(`(?:^|\\s)(?:${en}) only\\b`).test(x)
    || (en === 'India' && /\bIndian\s+(?:colleges?|universit|institut|students?|citizens?|nationals?|residents?)|\bpan[\s-]india\b/i.test(x))).map(([land]) => ({ land, said: x })));
  // 그 문장에 다른 나라가 하나라도 더 있으면(「from India and Nepal」) 한 나라만이라 하지 않는다
  const others = says.some((x) => LAND.some(([land, en]) => land !== x.land && new RegExp(`\\b(?:${en})(?![\\w'’])`).test(x.said)));
  return !others && new Set(says.map((x) => x.land)).size === 1 ? says[0]! : null;
}
/** 자격 줄 밖에서는 「누구를 받는다」고 말한 문장만 본다 — 「지난해 인도 550개 대학이 왔다」는 자격이 아니다 */
const INVITES = /\bopen (?:to|for)\b|\binvit(?:es?|ing)\b|\bonly\b/i;
const NOT_JUST_STUDENTS = /\b(?:professionals?|developers?|designers?|enthusiasts?|everyone|anyone|founders?|entrepreneurs?|builders?|compan(?:y|ies)|practitioners?|contributors?|researchers|scholars|freshers?|fresh graduates?|recent graduates?|residents?|citizens?|individuals|startups?|innovators)\b/i;
/** 「인도에 있는 학교 학생만」 — 학생 말고도 받으면 「인도에 있는 사람만」 */
export function landPhrase(land: string, evidence: readonly string[]): string {
  const t = evidence.join(' ').replace(/[^.;]*\b(?:not eligible|not allowed|no prior|cannot participate)\b[^.;]*/gi, '');
  return /\b(?:students?|undergraduates?|postgraduates?|colleges?|universit)/i.test(t) && !NOT_JUST_STUDENTS.test(t) ? `${land}에 있는 학교 학생만` : `${land}에 있는 사람만`;
}

/**
 * 「누구나」「대학생」이 확인되지 않으면 unsure — 화면은 대상을 적지 않고(audienceOf) 「질문 3개」도 「맞음」이라 하지 않는다(안 맞는 나이는 그대로 안 맞음).
 * unsure의 태그는 목록 거르기에만 쓴다.
 * said: 원문의 자격 줄(이름표 아래 전부) · narrow: 자격 칸 밖 원문에서 사람을 가리는 줄 · lands: 나라를 찾아볼 원문 줄
 */
export function confirmElig(l: Src, said: readonly string[], narrow: string | null, lands: readonly string[] = []): Confirmed {
  const had = l.constraints.unsure === true;
  const { unsure: _u, abroad: _a, ...base } = l.constraints;
  if ((base.region || base.regions?.length) && lands.some(line => /^관할 *구역 *[:：].*[가-힣]{1,6}[군구](?:[ (,]|$)/.test(line))) base.unsure = true;
  const claims = l.tags.some((t) => t === '누구나' || t === '대학생' || t === '신입생');
  const quote = l.eligibilityQuote, cell = !!quote && isClassCell(quote);
  const squash = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
  const own = quote && !cell && !squash(said.join('')).includes(squash(quote)) ? quote : null; // 인용이 자격 줄을 옮긴 것이면 따로 보지 않는다
  const lines = [...said, ...(own ? [own] : [])];
  const text = lines.join('\n'), korean = /[가-힣]/.test(text);
  const found = korean ? null : landOf(lines) ?? (WORLD.test(text) ? null : landOf(lands.flatMap((x) => x.split(/(?<=[.!?])\s+/)).filter((x) => INVITES.test(x)))), land = found?.land;
  if (!claims && !had && !land) return { eligibilityQuote: quote, tags: [...l.tags], constraints: base };
  // 자격 줄과 인용은 같은 글을 두 번 담기도 한다 — 각각 따로 본다
  const parts = [said.join('\n'), own ?? ''].filter(Boolean);
  const anyone = korean && !narrow && parts.length > 0 && parts.every((p) => saysAnyone(p, l.name)); // 영어 공고는 나라·나이를 끝까지 확인할 수 없어 「누구나」라 하지 않는다
  const college = anyone ? l.tags.includes('대학생') : korean ? parts.length > 0 && parts.every((p) => saysCollege(p, l.name)) : /\bCollege students only\b[^\n]*\bAll countries/i.test(text) && !/\bages?\b/i.test(text);
  const keep = l.tags.filter((t) => t !== '누구나' && t !== '대학생' && t !== '신입생');
  const stripped = !(anyone || college);
  const hint = stripped && !land ? hintsOf(l, said.join('\n') || quote || '', narrow, korean || !text) : [];
  const has = (t: EligibilityTag, sure: boolean) => (sure || hint.includes(t) ? [t] : []);
  const tags = [...has('대학생', college), ...keep, ...has('누구나', anyone)] as EligibilityTag[];
  const same = !!quote && !cell && squash(quote) === squash(said.join('')); // 이미 그 자격 줄 전부를 줄대로 담은 인용은 다시 잇지 않는다(§117)
  const q = !same && said.length && (cell ? PERSON.test(said.join('\n')) : stripped && !own) ? joinQuote(said) : quote;
  const c: Constraints = { ...base, open: anyone, studentOnly: college && !anyone && !new RegExp(ALSO.source).test(text) };
  return { eligibilityQuote: q, tags, constraints: { ...c, ...(stripped || land ? { unsure: true } : {}), ...(land ? { abroad: landPhrase(land, [...lines, found!.said]) } : {}) } };
}
/** 화면과 앱에 내보낼 때 — 확인 못 한 공고의 분류칸은 자격의 답이 아니라서 싣지 않는다(자료에는 거르기 근거로 남긴다) */
export const withoutCell = <T extends Src>(l: T): T => (l.constraints.unsure && l.eligibilityQuote && isClassCell(l.eligibilityQuote) ? { ...l, eligibilityQuote: null } : l);
/** 앱 상세에 내보낼 대상 — 앱은 인용이 없으면 태그를 자격으로 적으므로, 확인 못 한 「누구나」「대학생」은 싣지 않는다 */
export const sureTags = <T extends string>(l: { tags: readonly T[]; constraints: { unsure?: boolean } }): T[] => l.tags.filter((t) => !l.constraints.unsure || !/^(?:누구나|대학생|신입생)$/.test(t));
/** 확인은 못 했지만 거르기에는 남길 대상 — 원문(없으면 분류칸)이 그 사람을 받는다고 말하고, 가리는 말과 어긋나지 않을 때. 화면에는 적지 않는다(audienceOf) */
/** 학교 안에서만 안 가리는 칸(「전공 제한 없음」)은 누구나가 아니다(12/25 슈만 챌린지: 학부생 및 석사과정생) */
const ONE_CELL = /(?:전공|학년|학과|학점|학력|취업)[^.\n]{0,10}?제한\s*없음/g;
/** 청년정책 자료의 칸 가운데 하나만 안 가리는 것(「연령 제한없음」)도 누구나가 아니다. 사는 곳·등록 조건은 그 칸에 없다(12/25 임산부 지원 등 11쪽) */
const LONE_CELL = /^(?:연령|나이)\s*제한\s*없음$/;
/** 「누구나」 앞뒤에서 사람을 가리는 말 — 이수자, 태어난 해, 사는 곳, 학습자, 아마추어 */
const BOUND = /일반인[^.\n]{0,6}(?:불가|제외)|(?:이수|수료)한|\d{4}\s*년\s*생|(?:2030|\d0\s*대)\s*누구나|(?:스타트업|기업|학습자|중장년)\s*누구나|(?<!(?:한민국|국내|한국)\s*)(?:에|내)\s*거주하|(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충[청북남]|전[라북남]|경[상북남]|제주)\S{0,6}\s*(?:소재\s*)?대학생|아마추어\s*한정/;
function hintsOf(l: Src, e: string, narrow: string | null, korean: boolean): EligibilityTag[] {
  const out: EligibilityTag[] = [];
  const no = /(?:대학생|대학교)[^.\n]{0,12}(?:없음|불가|제외)/;
  const upper = /\bages?\s*\d+\s*(?:to|-|–)\s*1\d\b|\bclass(?:es)?\s+(?:\d|[IVX]+\b)|high[- ]school(?:ers| students)? only/i;
  if (korean ? new RegExp(COLLEGE.source).test(e) && !no.test(e) && !/학교 및 청소년 기관/.test(e) : !upper.test(e) && /\b(?:college|universit(?:y|ies)|under-?graduates?|post-?graduates?|UG|PG)\b/i.test(e)) out.push('대학생');
  if (korean && !narrow && (OPEN_WORD.test(e) || /제한\s*없음|일반인/.test(e.replace(ONE_CELL, ' '))) && !LONE_CELL.test(e.trim()) && !BOUND.test(e) && !GROUP_ANYONE.test(e) && !NAME_NARROW.test(l.name) && !/거주자?만|직장인\s*만|재학|\d\s*(?:세)?\s*[~∼–-]\s*\d{1,2}\s*세|이하|미만/.test(e)) out.push('누구나');
  return out;
}
/** 화면의 자격 인용 — 280자까지 줄 단위로. 「Eligibility:」 이름표가 남으면 모음 사이트 분류칸으로 읽혀 화면에서 빠지니 뗀다(§117) */
function joinQuote(said: readonly string[]): string {
  let q = '';
  for (const y of said) { const x = y.replace(/^Eligibility\s*:\s*(?=\S)/i, ''); if (q.includes(x)) continue; if (q && q.length + x.length > 280) break; q += (q ? ' ' : '') + x; }
  return q;
}
