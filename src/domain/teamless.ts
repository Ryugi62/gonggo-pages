// SPEC §75 — 팀원 찾기가 맞지 않는 공고. 확실한 근거가 있을 때만 종류를 주고, 애매하면 null(지금처럼 둔다). 순수.
// 할 일 줄과 첫 화면 미리보기만 쓴다. 초안을 만들 수 있는지는 core draftGate가 따로 정한다(보탠 이름을 거기 쓰면 주 버튼이 바뀐다).
import type { PublicListing } from './listing.ts';
import { isAudition } from './topic.ts';

/** scholarship 장학 · paper 서류로만 받는 지원금 · audition 오디션 · solo 개인만 되는 공고 */
export type Teamless = 'scholarship' | 'paper' | 'audition' | 'solo';

/** 요건만 맞으면 받는 지원의 이름 — core notWritingSupport가 이름으로 못 잡는 것 */
const PAPER_NAME = /유기농업자재|안정자금|육성자금|안정\s*지원|아침밥|저축계좌|결혼공제|모자보건|난임|산모|생식세포|한부모|치료비|택배비|이자\s*지원|아이\s*돌봄|아이보듬|건강검진|자격증\s*취득|일상돌봄|농기계|저온저장고|인건비|청소\s*비용|착한가격업소|안심식당|(?:시설|기기|감량기)\s*설치\s*지원|설치지원|교체\s*지원|학자금/;
/** 지원사업이 아닌 분류로 들어와도 서류로 받는 돈이 분명한 이름 */
const PAPER_ANY = /축하\s*지원금|대출\s*이자\s*지원|학자금\s*대출자/;
/** 사람이 계획서나 발표를 본다는 말 — 있으면 서류로만 받는 지원이 아니다 */
const JUDGED = /심사위원|평가위원|면접|발표\s*평가|대면\s*평가|배점|사업계획서|PT\b/;

/** 여럿이 함께 받는 오디션 — 걸그룹처럼 뽑아서 만드는 그룹은 아니다 */
const GROUP_AUDITION = /단체\s*오디션|솔로\s*[,·/]\s*듀엣|솔로는[^.\n]*밴드는/;

const JOIN = '(?:지원|참가|참여|신청|응모|출품|접수)';
const SOLO = new RegExp([
  `개인\\s*(?:단위\\s*)?(?:으로|${JOIN})?\\s*(?:으로)?만\\s*(?:가능|받|${JOIN})`,
  `(?<!(?:연합|혼합|타\\s?교|다른\\s*학교)\\s*)(?:팀|단체)\\s*(?:단위\\s*)?(?:이나\\s*듀엣\\s*)?${JOIN}?(?:은|는|이|가)?\\s*(?:불가|할 수 없|받지 않)`,
  '단체\\s*·\\s*법인\\s*불가',
  '공동\\s*(?:창작|집필|작업|응모)\\s*(?:작품)?(?:은|는)?\\s*(?:응모\\s*)?(?:불가|받지 않)',
  '\\b(?:solo|individual)\\s+(?:(?:participation|entry|entries)\\s+)?only\\b', 'only\\s+individual\\s+(?:participation|entries)', '\\bno\\s+teams\\b',
  '(?<!(?:specialization|college) )teams?\\s+(?:are\\s+)?not\\s+(?:allowed|permitted)', 'team\\s+(?:participation|entries)\\s+(?:is|are)\\s+not\\s+(?:allowed|permitted)',
  // 해외 대회가 적는 꼴. Individual participation 한마디만 있으면 팀이 안 된다는 말인지 몰라 둔다
  'team size\\s*:?\\s*(?:individual|solo|single)\\b(?![^\\n]*\\b(?:or|teams?)\\b)', 'team size\\s*:?\\s*1(?=\\s*(?:$|\\n|\\.))', '\\bmust be solo\\b', '\\bsolo[- ]only\\b',
  'participation(?: format)?\\s*:\\s*individual\\s+(?:participation\\s+)?\\(solo', '\\(solo participation\\)', '\\bcompete individually\\b(?!\\s+or\\b)',
  '\\b(?:is an?|it.s an?|flagship) (?:individual|solo) (?:[\\w-]+ ){0,2}(?:event|hackathon|challenge|competition|contest)\\b',
].join('|'), 'i');
/** 팀도 된다는 말 — 하나라도 있으면 둔다 */
const TEAM_OK = new RegExp([
  '개인\\s*(?:또는|혹은|이나|및|,|·|/)\\s*(?:\\d+\\s*인\\s*(?:이하|이내)?\\s*)?(?:팀|단체)', '(?:팀|단체)\\s*(?:또는|혹은|이나|및|,|·|/)\\s*개인',
  '팀\\s*(?:참가|참여|지원|신청)\\s*(?:도\\s*)?가능', '\\d\\s*인\\s*(?:이하|이내)[^.]{0,6}팀', '팀원|팀당', '개인\\s*(?:참가|출품|신청|접수)\\s*불가', '(?:팀|단체)\\s*(?:으로|접수|참가)?만',
  'teams?\\s+of\\s+(?:up\\s+to\\s+)?\\d', '\\d\\s*(?:-|–|to)\\s*\\d+\\s*members', 'individual(?:ly)?\\s+or\\s+(?:in\\s+|as\\s+)?(?:a\\s+)?teams?', 'team participation (?:is |are )?allowed', 'team size:?\\s*(?:[2-9]|1\\s*(?:-|–|to))',
].join('|'), 'i');

/** 팀으로 내는 장학(팀별 계획서 등) — 부서 이름(인재양성팀)은 낱말 앞이 한글이라 안 걸린다(12/25 재능봉사 캠프) */
const TEAM_SCHOLAR = /(?<![가-힣])팀별|한\s*팀을\s*이루|(?<![가-힣])팀\s*단위로|(?<![가-힣])팀을\s*(?:구성|꾸려)/;

/** text = 화면에 싣는 원문(공고 내용·자격·규정). official = 원문에 평가항목이 있음, notWriting = core notWritingSupport */
export function teamlessKind(l: Pick<PublicListing, 'name' | 'category'>, a: { text: string; official: boolean; notWriting: boolean }): Teamless | null {
  if (l.category === '장학') return TEAM_SCHOLAR.test(a.text) ? null : 'scholarship';
  if (a.notWriting) return 'paper';
  if ((l.category === '지원사업' ? PAPER_NAME : PAPER_ANY).test(l.name) && !a.official && !JUDGED.test(a.text)) return 'paper';
  if (isAudition(l) && (l.category === '공모전' || l.category === '대외활동') && !/창업/.test(l.name) && !TEAM_OK.test(a.text) && !GROUP_AUDITION.test(a.text)) return 'audition';
  return SOLO.test(a.text) && !TEAM_OK.test(a.text) ? 'solo' : null;
}
