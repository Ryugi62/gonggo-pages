import { youthOnly, type Welcome } from '@gonggokok/core';
import type { EligibilityTag } from './category.ts';

export type BusinessStatus = '없음' | '예비창업' | '사업자';
export type Region =
  | '서울' | '부산' | '대구' | '인천' | '광주' | '대전' | '울산' | '세종'
  | '경기' | '강원' | '충북' | '충남' | '전북' | '전남' | '경북' | '경남' | '제주';

export const REGIONS: Region[] = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

const REGION_ALIASES: [string, Region][] = [
  ['서울특별시', '서울'], ['부산광역시', '부산'], ['대구광역시', '대구'], ['인천광역시', '인천'], ['광주광역시', '광주'],
  ['대전광역시', '대전'], ['울산광역시', '울산'], ['세종특별자치시', '세종'], ['경기도', '경기'], ['강원특별자치도', '강원'],
  ['강원도', '강원'], ['충청북도', '충북'], ['충청남도', '충남'], ['전북특별자치도', '전북'], ['전라북도', '전북'],
  ['전라남도', '전남'], ['경상북도', '경북'], ['경상남도', '경남'], ['제주특별자치도', '제주'], ['제주도', '제주'],
  ...REGIONS.map((r) => [r, r] as [string, Region]),
];

/** 공고 인용에서 읽은 자격 조건. null/false = 조건 없음(또는 못 읽음). */
export interface Constraints {
  minAge: number | null;
  maxAge: number | null;
  studentOnly: boolean;
  region: Region | null;
  /** 여러 시도를 묶은 자격(「대구·경북 소재」) — 그 가운데 한 곳이면 된다. region과 같이 쓰지 않는다(12/27 #462c) */
  regions?: Region[] | null;
  /** 허용되는 사업자 상태. null = 사업자 조건 없음 */
  business: BusinessStatus[] | null;
  /** 「누구나」「제한 없음」 명시 */
  open: boolean;
  /** 원문 자격을 다 읽었는지 확신할 수 없음(§67) — 「맞음」이라 하지 않는다 */
  unsure?: boolean;
  /** 다른 나라에 있는 사람만 받는 공고의 자격 한 줄(「인도에 있는 학교 학생만」) */
  abroad?: string | null;
  /** 자격 글과 공고 내용이 함께 받는다고 말하는 답(§110 AC-110-11) — 없으면 모름 */
  welcome?: Welcome[];
}

const OPEN_RE = /누구나|제한\s*없|전\s*국민|국민\s*누구|일반인|모든\s*(?:사람|국민)|All countries|anyone/i;
/** 업종만 안 가린다는 말이지 아무나 낸다는 말이 아니다(12/26 「5인~49인 중소기업(업종제한 없음)」이 누구나로 읽힘) */
const FIELD_FREE = /(?:업종|업력)(?:\s*(?:[·ㆍ,/]|및)\s*(?:업종|업력))*\s*제한\s*없\S*/g;
const STUDENT_RE = /대학생|대학원생|대학\s*\(원\)\s*생|(?:대학|대학원)\S*\s*(?:재학생|휴학생|재·휴학생|재\/휴학생)|재·휴학생|Students only|(?:university|college) students/i;
const STUDENT_OPEN_RE = /누구나|일반인|일반|제한\s*없|전\s*국민|성인|직장인|청소년/;
const PRE_FOUNDER_RE = /예비\s*창업/;
const BUSINESS_RE = /사업자|소상공인|중소기업|창업\s*기업|창업\s*\d+\s*년|스타트업|기업|startups?\b/i;
const BUSINESS_NEG_RE = /기업\s*(?:불가|제외|참여\s*불가)|Companies[^·]*excluded/i;

/** 「만 14세 미만은 법정대리인 동의」는 나이 제한이 아니라 동의 안내다(12/25 미미홈: 누구나인데 13세 이하만으로 읽힘) */
const CONSENT = /(?:만\s*)?\d{1,2}\s*세\s*(?:미만|이하)(?:(?!\d\s*세)[^.\n]){0,30}?(?:법정\s*대리인|보호자|부모)/g;
/** 「만 14세 미만은 참여 불가」는 아래 끝이다 */
const TOO_YOUNG = /(?:만\s*)?(\d{1,2})\s*세\s*미만(?:\s*(?:인\s*)?(?:자|아동|어린이|참가자))?\s*(?:은|는)?\s*(?:참여|참가|지원|신청|응모|접수)?\s*(?:불가|할\s*수\s*없|제외)/g;
/** 회사가 뽑을 사람의 나이(「만 60세 이상 근로자를 고용할 사업장」)는 신청하는 쪽의 조건이 아니다(SPEC §83) */
const HIRE_AGE = /(?:만\s*)?\d{1,2}\s*세?\s*(?:이상\s*)?(?:[~∼\-–]\s*(?:만\s*)?\d{1,2}\s*세|세\s*(?:이상|이하|미만))(?=[^\n]{0,80}?(?:(?:채용|고용)(?!\s*(?:보험|된|되))|근로계약을\s*체결)[^\n]{0,40}?(?:사업장|사업체|기업))/g;
function parseAge(text: string): { minAge: number | null; maxAge: number | null } {
  const q = text.replace(HIRE_AGE, ' ').replace(CONSENT, ' ').replace(TOO_YOUNG, '$1세 이상');
  let m = q.match(/(?:만\s*)?(\d{1,2})\s*세?\s*(?:이상\s*)?[~∼\-–]\s*(?:만\s*)?(\d{1,2})\s*세/) ?? q.match(/만\s*(\d{1,2})\s*[~∼\-–]\s*(\d{1,2})(?!\d)/);
  if (m) return { minAge: Number(m[1]), maxAge: Number(m[2]) };
  let minAge: number | null = null;
  let maxAge: number | null = null;
  if ((m = q.match(/(?:만\s*)?(\d{1,2})\s*세\s*이하/))) maxAge = Number(m[1]);
  else if ((m = q.match(/(?:만\s*)?(\d{1,2})\s*세\s*미만/))) maxAge = Number(m[1]) - 1;
  if ((m = q.match(/(?:만\s*)?(\d{1,2})\s*세\s*이상/))) minAge = Number(m[1]);
  else if ((m = q.match(/Ages?\s*(\d{1,2})\s*\+/i))) minAge = Number(m[1]);
  return { minAge, maxAge };
}

/**
 * 12/27 — 「2008년생 ~ 2016년생」「2007년 이후 출생자」처럼 태어난 해로만 적힌 나이를 접수 해 기준 만 나이로 읽는다.
 * 생일을 모르니 끝은 넉넉히: 가장 늦게 난 해는 (해 - 그 해 - 1)살부터, 가장 일찍 난 해는 (해 - 그 해)살까지.
 * 부문이 여럿이면(Youth·Junior, 청년부·성인부) 모두 합친 폭. 아이 나이(출생아)·고용할 사람·홀로 쓴 「○년생까지」는 읽지 않는다.
 */
const INF = Number.POSITIVE_INFINITY;
const Y4 = '((?:19|20)\\d{2})';
const BORN_RANGE = [
  new RegExp(`${Y4}\\s*\\.\\s*\\d{1,2}\\s*\\.\\s*\\d{1,2}\\s*\\.?\\s*[~∼\\-–]\\s*${Y4}\\s*\\.\\s*\\d{1,2}\\s*\\.\\s*\\d{1,2}\\s*\\.?\\s*출생(?!아)`, 'g'),
  new RegExp(`${Y4}\\s*(?:년\\s*(?:생\\s*)?)?(?:[~∼\\-–]|부터)\\s*${Y4}\\s*년\\s*생`, 'g'),
];
const BORN_SIDE = /((?:19|20)\d{2}|['’‘]?\d{2})\s*년\s*(?:(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*)?(?:생\s*)?(?:\([^)]{0,12}\)\s*)?(?:및\s*)?(이후|이전)\s*(?:에\s*)?출생(?!아)/g;
const BORN_ONE = /((?:19|20)\d{2})\s*년\s*생(\s*까지)?/g;
const BORN_CUT = ['대학생', '대학원생', '일반인', '일반부', '성인', '청년'];
const bornSkip = (after: string) => /^[^.\n]{0,30}(?:고용|채용)/.test(after);
/** 태어난 해를 나이로 바꿀 기준 해 — 마감 해, 상시면 올해 */
export const bornYear = (deadline: string | null | undefined): number => Number(deadline?.slice(0, 4)) || new Date().getFullYear();
function parseBorn(quote: string, year: number): { lo: number; hi: number; gap: boolean } | 'unsure' | null {
  const base = Number(quote.match(/(20\d{2})\s*년\s*기준/)?.[1] ?? year);
  const yy = (t: string) => { const n = Number(t.replace(/['’‘]/g, '')); return t.replace(/['’‘]/g, '').length === 4 ? n : n <= base % 100 ? 2000 + n : 1900 + n; };
  let q = quote, lo = INF, hi = -INF, any = false, lone = false;
  const spans: [number, number][] = [];
  const take = (a: number, b: number, span = true) => { lo = Math.min(lo, a); hi = Math.max(hi, b); any = true; if (span) spans.push([a, b]); };
  for (const re of BORN_RANGE) q = q.replace(re, (m, a, b, off, all) => { if (bornSkip(all.slice(off + m.length))) return m; const [x, y] = [Number(a), Number(b)].sort(); take(x!, y!); return ' '; });
  q = q.replace(BORN_SIDE, (m, y, mo, d, side, off, all) => {
    if (bornSkip(all.slice(off + m.length))) return m;
    let n = yy(y);
    if (side === '이전') { if (Number(mo) === 1 && Number(d) === 1) n -= 1; take(-INF, n); } else take(n, INF);
    return ' ';
  });
  for (const m of q.matchAll(BORN_ONE)) { if (bornSkip(q.slice(m.index + m[0].length))) continue; if (m[2]) lone = true; else take(Number(m[1]), Number(m[1]), false); }   // 홀로 쓴 해는 「(2014년생) ~ (2002년생)」의 양 끝이라 빈 사이를 따지지 않는다
  if (lone && !any) return 'unsure';
  if (!any) return /\d{4}\s*년\s*생/.test(q) ? 'unsure' : null;
  let old = lo === -INF ? -INF : base - lo, young = hi === INF ? INF : base - hi - 1;   // old=가장 많은 나이, young=가장 적은 나이
  // 「5세(2023년생) ~ 19세(2009년생)」 — 곁에 적힌 나이도 받는다(셈하는 해가 달라 한 살 어긋나도 넉넉한 쪽)
  for (const m of quote.matchAll(/(\d{1,2})\s*세\s*\(\s*(?:19|20)\d{2}\s*년\s*생\s*\)/g)) { const n = Number(m[1]); if (Number.isFinite(old)) old = Math.max(old, n); if (Number.isFinite(young)) young = Math.min(young, n); }
  // 「성인 2008년생 및 이전 | 아역 2013년생 ~ 2017년생」처럼 부문 사이가 비면 그 사이 나이는 모르니 확인 필요
  spans.sort((x, y) => x[0] - y[0]);
  let reach = -INF, gap = false;
  for (const [a, b] of spans) { if (reach !== -INF && a > reach + 1) gap = true; reach = Math.max(reach, b); }
  return { lo: old, hi: young, gap };
}

const REGION_BLOCS: [string, Region[]][] = [
  ['수도권', ['서울', '인천', '경기']], ['충청권', ['대전', '세종', '충북', '충남']], ['호남권', ['광주', '전북', '전남']],
  ['동남권', ['부산', '울산', '경남']], ['부울경', ['부산', '울산', '경남']], ['대경권', ['대구', '경북']],
];
/** 시·군 → 시도(12/27 #18e6). 두 시도에 같은 이름이 있는 광주(경기)·고성은 뺀다. 「곡성군」「여수시」처럼 시·군을 붙여 쓴 것만 읽는다(「예산」「상주」「고령」은 다른 뜻). */
export const CITY_SIDO: [Region, string][] = [
  ['경기', '수원 성남 의정부 안양 부천 광명 평택 동두천 안산 고양 과천 구리 남양주 오산 시흥 군포 의왕 하남 용인 파주 이천 안성 김포 화성 양주 포천 여주 연천 가평 양평'],
  ['강원', '춘천 원주 강릉 동해 태백 속초 삼척 홍천 횡성 영월 평창 정선 철원 화천 양구 인제 양양'],
  ['충북', '청주 충주 제천 보은 옥천 영동 증평 진천 괴산 음성 단양'],
  ['충남', '천안 공주 보령 아산 서산 논산 계룡 당진 금산 부여 서천 청양 홍성 예산 태안'],
  ['전북', '전주 군산 익산 정읍 남원 김제 완주 진안 무주 장수 임실 순창 고창 부안'],
  ['전남', '목포 여수 순천 나주 광양 담양 곡성 구례 고흥 보성 화순 장흥 강진 해남 영암 무안 함평 영광 장성 완도 진도 신안'],
  ['경북', '포항 경주 김천 안동 구미 영주 영천 상주 문경 경산 의성 청송 영양 영덕 청도 고령 성주 칠곡 예천 봉화 울진 울릉'],
  ['대구', '군위'],   // 2023-07-01 경북에서 대구로 옮김
  ['경남', '창원 진주 통영 사천 김해 밀양 거제 양산 의령 함안 창녕 남해 하동 산청 함양 거창 합천'],
  ['제주', '제주 서귀포'],
];
const CITY_RE = new RegExp(`(${CITY_SIDO.flatMap(([, s]) => s.split(' ')).join('|')})(?:특례시|시|군)`, 'g');
const citySido = (base: string): Region => CITY_SIDO.find(([, s]) => s.split(' ').includes(base))![0];
/** 광주의 다섯 구 — [전남광주] 꼬리표 안에서만 광주로 읽는다(다른 시에도 같은 구 이름이 있다) */
const GWANGJU_GU = /^(?:광산구|동구|서구|남구|북구)/;
/** 전국에서 낸다는 말 — 꼬리표·제목으로 지역을 좁히지 않는다(보성군 「국내ㆍ외 단체관광객 유치 여행사」) */
const NATIONWIDE = /국내\s*[ㆍ·]?\s*외|전국|지역\s*(?:제한\s*없|무관)|관내\s*[ㆍ·]\s*외|관내외/;
/** 밖에 있어도 낼 수 있는 말 — 「연천군으로 이전 예정인」「사업확장을 희망하는」「정착을 희망하는」「생활인구」「거주하거나 활동하는」 */
const OUTSIDER = /이전\s*(?:예정|희망|할)|(?:사업\s*)?확장을\s*희망|정착을\s*희망|이주\s*(?:예정|희망)|생활인구|거주하거나\s*(?:\S+\s*){0,3}활동|기반으로\s*활동/;
/** 자격이 그 시·도·시군 안인 것 — 「관내 소재」「도내 중소기업」. 어디인지는 제목에서 읽는다 */
const LOCAL_WORD = /(?:관내|도내|군내|시내(?=\s*(?:거주|소재)))(?!\s*[ㆍ·]\s*외|외)/;
/** 제목(꼬리표 포함)에서 처음 나오는 시도나 시·군 */
function placeInName(name: string): { r: Region; city: boolean } | null {
  const tag = name.match(/^\s*\[([^\]]{2,20})\]/)?.[1]?.trim();
  const tagBase = tag?.replace(/(?:특례시|시|군)$/, '');
  if (tagBase && CITY_SIDO.some(([, s]) => s.split(' ').includes(tagBase))) return { r: citySido(tagBase), city: true };
  let best: { i: number; r: Region; city: boolean } | null = null;
  for (const [alias, r] of REGION_ALIASES) {
    const i = name.search(new RegExp(`${alias}(?!광주)`));
    if (i >= 0 && (!best || i < best.i)) best = { i, r, city: false };
  }
  for (const m of name.matchAll(CITY_RE)) if (!best || m.index! < best.i) { best = { i: m.index!, r: citySido(m[1]!), city: true }; break; }
  return best;
}
/** [전남광주](전남광주통합특별시) 꼬리표 — 제목의 시군구나 자격 글로 전남·광주를 가르고, 못 가르면 둘 다 */
function jeonnamGwangju(quote: string, name: string): Regions {
  const rest = name.replace(/^\s*\[[^\]]*\]\s*/, '');
  const city = rest.match(new RegExp(`^${CITY_RE.source}`));
  if (city && citySido(city[1]!) === '전남') return { region: '전남', regions: null, local: 'city' };
  if (GWANGJU_GU.test(rest)) return { region: '광주', regions: null, local: /^광산구/.test(rest) || /관내/.test(quote) ? 'city' : 'sido' };
  const text = `${quote} ${rest}`;
  if (/\d\s*개\s*자치구|구\s*광주광역시|광주광역시/.test(text)) return { region: '광주', regions: null, local: 'sido' };
  if (/도내|전라남도|전남(?!광주)/.test(text)) return { region: '전남', regions: null, local: 'sido' };
  return { region: null, regions: ['광주', '전남'], local: 'sido' };
}
const REGION_ALT = REGION_ALIASES.map(([a]) => a).join('|');
const REGION_BEFORE = new RegExp(`(${REGION_ALT})\\s*(?:[·ㆍ・,/]|및|또는|과|와)?\\s*$`);
const aliasRegion = (a: string): Region => REGION_ALIASES.find(([x]) => x === a)![1];
/** 지역 하나면 region, 여러 시도를 묶었으면 regions(12/27 #462c: 841c045는 비워서 다른 지역 사람에게도 맞음이 나왔다) */
/** local — 꼬리표·관내·시군 이름으로 정한 지역(12/27 #18e6). city면 시도보다 좁은 시군구 자격이라 시도 안이어도 맞음이라 하지 않는다 */
type Regions = { region: Region | null; regions: Region[] | null; local?: 'city' | 'sido' };
function parseRegions(quote: string, name: string): Regions {
  if (/전국\s*(?:기업|사업자|기관|중소기업)|(?<!기술)이전\s*(?:예정|희망)기업/.test(quote)) return { region: null, regions: null, local: 'city' };
  const places = quote.match(/참여\s*가능\s*지역\s*[:：]\s*([^\n]+)/)?.[1];
  if (places) {
    const cities = [...places.matchAll(CITY_RE)];
    const provinces = new Set(cities.map(m => citySido(m[1]!)));
    if (provinces.size === 1 && cities.length === places.split(/[,ㆍ·]/).length) {
      return { region: cities.length ? citySido(cities[0]![1]!) : null, regions: null, local: 'city' };
    }
  }
  const prefix = name.match(/^\s*\[([^\]]{2,20})\]/);
  if (prefix) {
    const hit = REGION_ALIASES.find(([a]) => prefix[1].trim() === a);
    if (hit) return { region: hit[1], regions: null };
    // 「[대구ㆍ경북ㆍ전북]」「[충남ㆍ충북ㆍ대전ㆍ세종]」 — 꼬리표 낱말이 모두 시도면 그 묶음(12/27 #462c 검수 막힘 1)
    const parts = prefix[1].split(/\s*[·ㆍ・,/]\s*/);
    const hits = parts.map((x) => REGION_ALIASES.find(([a]) => x.trim() === a)?.[1]);
    if (parts.length > 1 && hits.every(Boolean)) return { region: null, regions: REGIONS.filter((r) => hits.includes(r)) };
  }
  // 12/26 — 「○○ 소재 기업은 신청 제외」는 그 지역만 못 내는 것이라 조건이 아니다
  const found = new Set<Region>();
  for (const [alias, region] of REGION_ALIASES) {
    // 12/27 검수 막힘 1: 「전북 지역 중기업」「경남 지역 거주자」「서울/경기 청년」「전남통합특별시 소재」도 같은 자격
    const re = new RegExp(`${alias}(?:통합특별시)?\\s*(?:내\\s*|지역에\\s*)?(?:거주|소재|주소|도민|시민|주민|청년|지역\\s*(?:청년|기업|소상공인|주민|거주|중기업|중소기업|소기업|소재))(?!\\s*(?:기업|업체|자)?(?:은|는)?\\s*(?:신청\\s*)?제외)`, 'g');
    for (const m of quote.matchAll(re)) {
      if (/^[^,.;:()\n]{0,14}출신/.test(quote.slice(m.index + m[0].length))) continue;
      if (/우대[^.\n]{0,20}$/.test(quote.slice(0, m.index))) continue;   // 「우대 사항 : 대구·경북 지역 거주자」는 자격이 아니다(2027-022eb30b)
      if (/^청년/.test(m[0].slice(alias.length).trim()) && /^\s*기본\s*조례/.test(quote.slice(m.index + m[0].length))) continue;   // 「서울특별시 청년 기본 조례에 따른 청년」은 나이 뜻   // 「경남지역에 소재한 고등학교 출신」은 지금 사는 곳이 아니다
      found.add(region);
      // 「서울, 인천, 경기, 강원 소재」 — 앞에 줄줄이 붙은 시도도 같은 자격
      let head = quote.slice(0, m.index);
      for (let b = head.match(REGION_BEFORE); b; b = head.match(REGION_BEFORE)) {
        found.add(aliasRegion(b[1]!));
        head = head.slice(0, b.index);
      }
    }
  }
  // 「수도권 거주」「충청권 소재」 — 권 이름도 그 시도 묶음. 「비수도권」은 반대 뜻이라 안 읽는다(12/27 검수 막힘 1)
  for (const [bloc, rs] of REGION_BLOCS) {
    for (const m of quote.matchAll(new RegExp(`(?<!비)${bloc}\\s*(?:내\\s*|지역\\s*)?(?:거주|소재)`, 'g'))) {
      if (/우대[^.\n]{0,20}$/.test(quote.slice(0, m.index))) continue;
      rs.forEach((r) => found.add(r));
    }
  }
  // 「시흥시민」「여수시 소재」「순천시에 사업장」 — 시·군 이름도 그 시도(12/27 #18e6)
  const outsider = NATIONWIDE.test(quote) || OUTSIDER.test(quote);
  const bySido = found.size > 0;
  let local: Regions['local'];
  if (!outsider) for (const m of quote.matchAll(new RegExp(`${CITY_RE.source}(?:민|\\s*(?:내\\s*|에\\s*)?(?:거주|소재|사업장|본사|주소))`, 'g'))) {
    if (/^[^,.;:()\n]{0,14}출신/.test(quote.slice(m.index + m[0].length))) continue;
    if (/우대[^.\n]{0,20}$/.test(quote.slice(0, m.index))) continue;
    found.add(citySido(m[1]!));
    if (!bySido) local = 'city';
  }
  // 「관내 소재 중소기업」「도내 소상공인」 — 어디 안인지는 제목에서(12/27 #18e6)
  // 12/27 #18e6 — [전남광주] 꼬리표만 있고 자격 글에 지역이 없어 다른 지역 사업자에게도 맞음이 떴다
  if (found.size === 0 && !outsider && prefix?.[1]?.trim() === '전남광주') return jeonnamGwangju(quote, name);
  if (found.size === 0 && !outsider && LOCAL_WORD.test(quote)) {
    const at = placeInName(name);
    if (at) { found.add(at.r); local = at.city ? 'city' : 'sido'; }
  }
  const tail = local ? { local } : {};
  if (found.size === 0) return { region: null, regions: null };
  if (found.size === 1) return { region: [...found][0]!, regions: null, ...tail };
  return { region: null, regions: REGIONS.filter((r) => found.has(r)), ...tail };
}

/** 자격 인용(quote)과 공고명(name)에서 조건을 읽는다. 나이는 인용에서만 읽는다. */
export function parseConstraints(quote: string, name: string, year: number = new Date().getFullYear()): Constraints {
  const text = `${quote} ${name}`;
  const free = quote.replace(FIELD_FREE, ' ');
  const open = OPEN_RE.test(free);
  let { minAge, maxAge } = parseAge(quote);
  const b = minAge === null || maxAge === null ? parseBorn(quote, year) : null;
  // 12/27 검수 막힘 1 — 공고명에 있는 부문(대학생·일반 등)이 인용에 없으면 인용이 잘린 것(2027-it-it-deb67d5a 「대학에 진학한 경우 참」에서 끊겨 대학생 칸이 빠짐). 위 끝은 채우지 않고 확인 필요
  const cut = b !== null && b !== 'unsure' && maxAge === null && Number.isFinite(b.lo) && BORN_CUT.some((w) => name.includes(w) && !quote.includes(w));
  if (b && b !== 'unsure') {
    if (minAge === null && Number.isFinite(b.hi)) minAge = Math.max(0, b.hi);
    if (maxAge === null && Number.isFinite(b.lo) && !cut) maxAge = b.lo;
  }
  const studentOnly = STUDENT_RE.test(text) && !STUDENT_OPEN_RE.test(free);
  let business: BusinessStatus[] | null = null;
  if (!open && !BUSINESS_NEG_RE.test(text)) {
    if (PRE_FOUNDER_RE.test(text)) business = ['예비창업', '사업자'];
    else if (BUSINESS_RE.test(text)) business = ['사업자'];
  }
  const { region, regions, local } = parseRegions(quote, name);
  const born = (minAge === null && maxAge === null && b === 'unsure') || (b !== null && b !== 'unsure' && b.gap) || cut;
  const narrow = local === 'city' || (!!local && minAge === null && maxAge === null && !studentOnly && business === null && !open);
  return { minAge, maxAge, studentOnly, region, ...(regions ? { regions } : {}), business, open, ...(born || narrow ? { unsure: true } : {}) };
}

export function tagsFor(quote: string, name: string, c: Constraints): EligibilityTag[] {
  const text = `${quote} ${name}`;
  const tags: EligibilityTag[] = [];
  if (c.studentOnly || /대학생|대학원생|재학생|휴학생|Students/i.test(text)) tags.push('대학생');
  if (/청년/.test(text) || (c.maxAge !== null && c.maxAge <= 39 && c.maxAge >= 24)) tags.push('청년');
  if (c.open && !youthOnly(name, quote)) tags.push('누구나');   // 「초·중·고등학생 누구나」는 학생 안의 누구나(core youthOnly, 웹 검수3 r1)
  if (c.business) tags.push('창업자');
  return tags;
}

// 오민성 대조표 18 「신입생은 링커리어 모름」 — 신입생 입구(/t/freshman/)는 학년 제한 없는 대학생 공고(국내). 매일 공급 회차가 손 없이 갱신한다.
const GRADE_LIMIT = /[2-4]\s*학년|고학년|졸업\s*예정|졸업생|졸업자|\d\s*학기\s*이상|석사|박사|대학원생\s*만|대학원생만/;
const SCHOOL_ONLY = /초[·ㆍ,\s]*중[·ㆍ,\s]*고|초등학생|중학생|고등학생|청소년/;
export function withFreshmanTag<T extends { tags: EligibilityTag[]; eligibilityQuote?: string | null; name: string }>(l: T): T {
  if (l.tags.includes('신입생')) return l;
  if (!l.tags.includes('대학생')) return l;   // 12/15 검수 r1: 「누구나」 일반 공고(결혼공제·태교)는 신입생 입구에 안 맞음
  if (!/[가-힣]/.test(l.name)) return l;   // 12/15 검수 r2: 한글 없는 해외 공고 제외
  const text = `${l.eligibilityQuote ?? ''} ${l.name}`;
  if (GRADE_LIMIT.test(text) || SCHOOL_ONLY.test(text)) return l;
  return { ...l, tags: [...l.tags, '신입생'] };
}
