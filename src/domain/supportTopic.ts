// SPEC §106 — 지원사업 주제 넷을 고르는 규칙. 재료는 공개 필드(이름·대상·자격 문장)뿐, 순수.
// 이름 낱말로 찾되, 낱말은 맞아도 받는 사람이 다른 것(직원 기숙사를 빌리는 회사, 사람을 뽑는 기업, 창업기업을 돕는 기관)은 뺀다.
import type { PublicListing } from './listing.ts';

type Item = Pick<PublicListing, 'name' | 'tags' | 'eligibilityQuote'>;
/** 회사가 신청하는 것 — 월세와 취업은 사람이 받는 것만 싣는다 */
const forFirm = (l: Item): boolean => l.tags.includes('창업자') || /(?:참여|참가|구인|채용)\s*기업|기업\s*모집/.test(l.name);

const HOUSING = /월세|전세(?!\s*버스)|주거|주택|임차보증금|임대차보증금|기숙사|이사비|단기\s*숙소|행복원룸|집드림|복비|중개\s*(?:보수|수수료)|머물자리/;
export const isHousing = (l: Item): boolean => HOUSING.test(l.name) && !forFirm(l) && !/환경\s*개선/.test(l.name);

const JOB = /취업|면접|구직|자격증|응시료|일경험|인턴|일자리|이력서|증명사진|직업\s*훈련|직무|도전\s*지원|청년성장프로젝트|잡\s*\(?JOB|정장|활력옷장|고용서비스|채용\s*연계|공공근로|뉴딜\s*아카데미|청년-기업 어울림|공동훈련센터/i;
/** 이름은 일자리인데 돈을 받거나 신청하는 쪽이 회사이거나, 이미 다니는 사람 몫인 것 */
const JOB_FIRM = /도약\s*장려금|시니어\s*인턴|현장실습\s*훈련|안심공제|군민채용제|희망일자리|잡\s*\(JOB\)\s*(?:매칭\s*인턴|챌린지)/;
export const isJob = (l: Item): boolean => JOB.test(l.name) && (/구직자/.test(l.name) || !forFirm(l)) && !JOB_FIRM.test(l.name);

const STARTUP = /창업|스타트업|start-?ups?\b|액셀러|accelerat|앤틀러|antler|entrepreneur|AWS Activate|디캠프|\bTIPS\b|팁스|청년\s*사업가/i;
const STARTUP_WHO = /예비\s*\)?\s*창업|(?:창업|업력)\s*\d+년\s*이내/;
/** 창업하는 사람이 아니라 돕는 기관이나 상 받을 사람을 찾는 것, 상가 분양, 공고가 아닌 안내 글 */
const STARTUP_NOT = /주관기관|멘토\s*기관|포상|추천\s*공고|채용기업|수의계약|임대공급|요약본|통합\s*공고/;
const RECRUIT_PROVIDER = /(?:(?:협업|협력|운영|수행|전담|지원|위탁|참여|연계)기관|공급기업|운영사|수행사|위탁사)(?:[(（][^()（）]*[)）])?(?:추가|신규|재)?(?:모집|선정|공모)/;
const startupWho = (q: string): boolean => !/중견/.test(q) && STARTUP_WHO.test(q.replace(/취업 [^·]*/g, ''));
export const isStartup = (l: Item): boolean => (STARTUP.test(l.name) || startupWho(l.eligibilityQuote ?? '')) && !STARTUP_NOT.test(l.name) && !RECRUIT_PROVIDER.test(l.name.replace(/\s/g, ''));

const SMALL = /소상공인|소공인|자영업|청년상인|착한가격업소|골목|상점/;
/** 이름에 없어도 자격 문장이 소상공인만 말하면 싣는다. 중소기업과 함께 받는 것은 이름에 있을 때만 */
const smallOnly = (q: string): boolean => /소상공인/.test(q) && !/중소|중기업|중견|스타트업|기업ㆍ|벤처/.test(q);
export const isSmallBiz = (l: Item): boolean => (SMALL.test(l.name) || smallOnly(l.eligibilityQuote ?? '')) && !/골목형\s*상점가/.test(l.name);   // 골목형상점가 지정은 상인회가 신청한다

export const SUPPORT_TOPICS: readonly { slug: string; name: string; lead: string; pick: (l: Item) => boolean }[] = [
  { slug: 'housing', name: '월세와 주거', lead: '청년 월세, 전세 대출이자와 보증료, 이사비, 중개수수료', pick: isHousing },
  { slug: 'job', name: '취업과 면접', lead: '면접 정장과 증명사진, 자격증 응시료, 직업훈련, 구직 수당', pick: isJob },
  { slug: 'startup', name: '창업', lead: '창업 자금, 입주 공간, 투자, 창업 교육', pick: isStartup },
  { slug: 'small-business', name: '소상공인', lead: '대출과 보증, 이자 지원, 보험료, 온라인 판매 지원', pick: isSmallBiz },
];
