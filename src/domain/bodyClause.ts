// SPEC §128 — 공고 내용(원문에서 옮긴 글)의 문장에서 AI 허용, 중복 지원·수상, 개인 참가를 읽는다. 순수.
// 조항 칸(clauses)은 운영자 메모의 「」 인용에서만 나와서 자동 수집 공고에는 비어 있다. 모음이 그 칸만 읽어 0건이 됐다(12/29).
// 문장 그대로만 돌려주고, 방향이 애매하면 null. 짐작으로 붙이지 않는다.
import type { ClauseKind } from './clause.ts';

export interface BodyDup { stance: 'ALLOW' | 'LIMIT'; kind: ClauseKind; quote: string }

/** 줄 → 문장. 머리글(##)은 뺀다 */
export const sentencesOf = (lines: readonly string[]): string[] =>
  lines.filter((l) => !l.startsWith('## ')).flatMap((l) => l.split(/(?<=[.!?。])\s+/)).map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length >= 4 && s.length <= 300);

const AI = '(?:(?<![A-Za-z])AI(?![A-Za-z])|인공\\s*지능|chat\\s*gpt|챗\\s*gpt|생성형)';
const AI_ANY = new RegExp(AI, 'i');
const NEG = /불가(?!피)|금지|않|없|못\s*하|안\s*[되돼]|제외|취소|\b(?:no|not|never|without|prohibit\w*|ban(?:ned)?|disqualif\w*|avoid\w*)\b/i;
/** 이미 금지로 읽힌 공고의 근거 문장(판정은 여기서 하지 않는다) */
export const aiBanSentence = (lines: readonly string[]): string | null => sentencesOf(lines).find((s) => AI_ANY.test(s) && NEG.test(s)) ?? null;
/** 이 말이 끼면 도구를 써도 된다는 뜻이 아니다 — 「AI 활용 능력에 관계없이」, 「AI 활용 교육 수강 가능」, 「AI 이용권」 */
const AI_OTHER = /능력|경험|역량|관계\s*없이|무관|교육|수강|강의|이용권|플랫폼|상업적|designated|provided by/;
const KO_ALLOW = new RegExp(`${AI}[^.!?]{0,40}?(?:(?:사용|활용|이용)(?:이|도|은|을|하는\\s*것[이도은])?\\s*(?:모두\\s*)?(?:가능|허용|할\\s*수\\s*있)|(?:사용|활용|이용)한\\s*(?:작품|영상|결과물|콘텐츠)[^.!?]{0,8}(?:출품|제출|응모)\\s*가능|(?:사용|활용|이용)(?:하셔도|해도|하여도)\\s*(?:됩니다|돼요|된다|무방)|생성한[^.!?]{0,20}(?:제출|출품|응모)할\\s*수\\s*있|로\\s*(?:만든|제작한|작업한|생성한)[^.!?]{0,20}도\\s*(?:제출\\s*|출품\\s*)?가능)`, 'i');
const EN_ALLOW = /(?<![A-Za-z])AI(?![A-Za-z])[^.!?]{0,60}?\b(?:permitted|allowed)\b|\bmay use\b[^.!?]{0,80}?(?<![A-Za-z])AI(?![A-Za-z])/i;

/** AI를 써도 된다고 적은 문장. 같은 공고가 다른 문장에서 AI를 막으면(일부만 허용) null */
export function aiAllowQuote(lines: readonly string[]): string | null {
  const all = sentencesOf(lines);
  if (all.some((s) => AI_ANY.test(s) && NEG.test(s) && !AI_OTHER.test(s))) return null;
  return all.find((s) => {
    const m = KO_ALLOW.exec(s) ?? EN_ALLOW.exec(s);
    return !!m && !NEG.test(s) && !AI_OTHER.test(m[0]);
  }) ?? null;
}

/** 다른 줄로 이어지는 말에서 끊긴 문장 — 뒤에 반대 조건이 올 수 있어 싣지 않는다 */
const CUT = /(?:으나|지만|는데)[,，]?\s*\S{0,3}$/;
const LIMIT = /불가|금지|제한(?!\s*없)|제외|취소|환수|미지원|없(?:습니다|음|다|는)|않|못\s*함|안\s*됨/;
/** 겹쳐 내거나 겹쳐 받는 일 — 같은 작품을 두 번 올리는 「중복 제출·출품·접수」는 다른 이야기라 뺀다 */
const DUP = /중복\s*(?:으로\s*|하여\s*|해서\s*)?(수상|시상|수혜|지원|신청|참여|참가|응모|투고|지급|받을)/;
const DUP_OK = /중복\s*(?:으로\s*받을\s*수\s*있|(?:지원|신청|수혜|참여|응모)[^.,;()]{0,18}?가능)/;
const CHECKING = /중복\s*(?:여부|확인|방지|선택|시청|제외)|중복\s*(?:지원|참여|응모)\s*여부|중복\s*참여\s*시/;
const OTHER = /(?:타|다른|국내외|기존)\s*(?:공모전|대회|경진대회|공모|콘테스트)[^.]{0,40}?(?:수상|입상|당선|출품|응모)|기\s*수상\s*(?:작|아이디어)/;
/** 다른 대회 수상작·출품작 이야기에서 막는 말 */
const OTHER_NO = /불가|(?:할|될)\s*수\s*없|(?:대상에서|심사)\s*제외|취소|적이\s*없는|사실이\s*없는|(?:출품|응모|발표)(?:되지|하지)\s*않/;
const OTHER_OK = /(?:수상작|출품작|수상한\s*작품)[^.]{0,8}(?:출품|응모|참가|제출)?\s*(?:도\s*)?(?:가능|할\s*수\s*있)/;

export function duplicateQuote(lines: readonly string[]): BodyDup | null {
  for (const s of sentencesOf(lines)) {
    if (CUT.test(s)) continue;
    if (OTHER.test(s)) {
      if (OTHER_NO.test(s)) return { stance: 'LIMIT', kind: 'DUPLICATE_AWARD', quote: s };
      if (OTHER_OK.test(s)) return { stance: 'ALLOW', kind: 'DUPLICATE_AWARD', quote: s };
    }
    const m = DUP.exec(s);
    if (!m || CHECKING.test(s)) continue;
    const kind: ClauseKind = /수상|시상/.test(m[1]!) ? 'DUPLICATE_AWARD' : 'DUPLICATE_BENEFIT';
    if (LIMIT.test(s.slice(m.index).replace(/제한\s*없\S*|제한\s*기준/g, ''))) return { stance: 'LIMIT', kind, quote: s };
    if (DUP_OK.test(s)) return { stance: 'ALLOW', kind, quote: s };
  }
  return null;
}

const SOLO_KO = /개인\s*(?:또는|혹은|및|·|⋅|\/|,|이나|도|단위|참가|참여|신청|출품|응모)(?!\s*(?:법인|사업자|기업|단체\s*회원))|1\s*인\s*(?:참가|참여|신청|출품|팀)|(?:혼자|단독)\s*(?:참가|참여|신청|출품|응모)|개인으로\s*(?:참가|참여|신청|출품|응모)/;
const SOLO_EN = /\bindividual (?:participation|entries|participants)\b|\bindividuals? or (?:in )?teams?\b|\bindividual[- ]only\b|\bstrictly individual\b|\bsolo (?:or teams?|participation|entries|participants|builders)\b|\bparticipation(?: type)?\s*:\s*individual\b|\b(?:team size|teams?)\s*(?::|of|is)?\s*(?:of\s*)?1\s*(?:-|–|to)\s*\d/i;
const SOLO_NO = /개인\s*(?:참가|참여|신청|출품|응모)\s*(?:은|는)?\s*(?:불가|안\s*[됨되]|할\s*수\s*없)|not allowed|not eligible|not permitted|법인|기업|기관|입주|개인\s*(?:정보|사업|회원|통장|계좌|SNS|인스타|홈페이지)|시상|\[[^\]]*(?:입력|기재)[^\]]*\]/i;

/** 혼자 내도 된다고 적은 문장 */
export const soloQuote = (lines: readonly string[]): string | null =>
  sentencesOf(lines).find((s) => (SOLO_KO.test(s) || SOLO_EN.test(s)) && !SOLO_NO.test(s)) ?? null;
