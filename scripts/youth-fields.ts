// SPEC §105 — 온통청년 정책 한 줄 → 공고의 이름, 주최, 자격 칸, 공고 내용. 온통청년 상세가 보여 주는 규칙대로 옮긴다. 순수.
import { REGIONS, tagsFor, type Constraints, type Region } from '../src/domain/eligibility.ts';
import type { EligibilityTag } from '../src/domain/category.ts';
import { isClean } from '../src/domain/privacy.ts';
import type { YouthPolicy } from './youth-apply-lib.ts';

export type YouthFields = { name: string; organizer: string | null; eligibilityQuote: string | null; constraints: Constraints; tags: EligibilityTag[]; formOnly?: true; lines: string[] };

const SIDO: Record<string, Region> = { 서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주' };
/** 전남광주통합특별시는 구면 광주, 시군이면 전남이다 */
const sidoOf = (place: string): Region | null => { const [a, b = ''] = place.split(/\s+/); return a === '전남광주통합특별시' ? (/구$/.test(b) ? '광주' : '전남') : SIDO[a!] ?? null; };
const MARKS: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ', middot: '·', sdot: '·', bull: '·', '#8228': '·', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ndash: '~', rarr: '→', rArr: '→', hellip: '…' };
const clean = (s: string | undefined) => (s ?? '').replace(/&amp;/g, '&').replace(/&amp;/g, '&').replace(/&(#?\w+);/g, (m, k: string) => MARKS[k] ?? m);
const NATION = 13; // 이만큼 넘는 시도가 들어 있으면 전국 정책이다(12/28: 13곳 이상 242개, 8곳 2개, 3곳 1개, 나머지는 한 곳)

type Live = { quote: string | null; region: Region | null; regions: Region[] | null; city: string | null };
function live(p: YouthPolicy): Live {
  const places = (p.STDG_NM ?? '').split(',').map((s) => s.trim()).filter(Boolean), got = new Set(places.map(sidoOf).filter((r): r is Region => !!r)), all = REGIONS.filter((r) => got.has(r));
  if (!all.length || all.length >= NATION) return { quote: null, region: null, regions: null, city: null };
  if (/거주지\s?(?:무관|제한\s?없)/.test(`${p.PLCY_EXPLN_CN ?? ''} ${p.PLCY_SPRT_CN ?? ''} ${p.ADD_APLY_QLFC_CND_CN ?? ''}`)) return { quote: null, region: null, regions: null, city: null };
  if (all.length > 1) return { quote: `${all.join('·')} 거주`, region: null, regions: all, city: null };
  // 한 시의 구를 모두 고른 것은 그 시다(전주시 완산구, 전주시 덕진구)
  const cities = new Set(places.map((s) => s.split(/\s+/).slice(0, 2).join(' '))), one = places.length === 1 ? places[0]! : cities.size === 1 && /시$/.test([...cities][0]!) ? [...cities][0]! : null;
  const parts = one ? one.split(/\s+/) : [], town = parts[1] && parts[1] !== parts[0] && all[0] !== '세종' ? parts[1] : null;
  // 도의 부서가 도 이름만으로 올렸는데 시군 하나만 골라 둔 것은 도 전체 사업이다(경북 청년신혼부부 월세가 울진군으로만 올라와 있다)
  const org = p.SPRVSN_INST_CD_NM ?? '', stem = town?.slice(0, -1) ?? '', whole = !!town && /^(?:\S+도|제주도청)\s+\S+(?:국|실|본부|관|과)(?:\s|$)/.test(org) && !`${org} ${p.PLCY_NM} ${p.PLCY_EXPLN_CN ?? ''}`.replace(/^\S+/, '').includes(stem);
  if (!town || whole) return { quote: `${all[0]} 거주`, region: all[0]!, regions: null, city: null };
  return { quote: /구$/.test(town) || /^(?:광주시|고성군)$/.test(town) ? `${all[0]} ${town} 거주` : `${town} 거주`, region: all[0]!, regions: null, city: town };
}

const RANGE = /(?:만\s*)?(\d{2})\s*세?\s*(?:이상)?\s*[~∼～–-]\s*(?:만\s*)?(\d{2})\s*세/g;
/** 청년이 아니어도 되는 정책 — 글의 나이는 청년이 더 받는 조건이거나 부부 가운데 한 사람 것이다 */
const WIDER = /청년\*?\s?외|일반층|일반인\s?:|중\s?(?:1명|한\s?명|1인)\s?이\s*(?:만\s|만?\d|청년)/;
/** 「19세 이상 30세 미만」은 29세까지다 */
const UNDER = /(\d{2})\s*세?\s*(?:이상\s*[~∼～–-]?|[~∼～–-])\s*(?:만\s*)?(\d{2})\s*세\s*미만/;
/** 상세는 제한 여부가 Y면 제한없음으로 보여 준다. 글의 나이가 칸과 다르면 글을 따르고, 글 안에서도 갈리면 말하지 않는다 */
function age(p: YouthPolicy): [number | null, number | null] | null {
  const body = `${p.PLCY_NM ?? ''} ${p.PLCY_EXPLN_CN ?? ''} ${p.PLCY_SPRT_CN ?? ''} ${p.ADD_APLY_QLFC_CND_CN ?? ''}`;
  if (WIDER.test(body)) return null;
  const under = UNDER.exec(body);
  if (under && Number(under[1]) >= 13) return [Number(under[1]), Number(under[2]) - 1];
  const said = [...new Set([...body.matchAll(RANGE)].filter((m) => Number(m[1]) >= 13 && Number(m[2]) > Number(m[1])).map((m) => `${m[1]}~${m[2]}`))];
  if (said.length > 1) return null;
  if (said.length === 1) return said[0]!.split('~').map(Number) as [number, number];
  const lo = Number(p.SPRT_TRGT_MIN_AGE), hi = Number(p.SPRT_TRGT_MAX_AGE);
  if (p.SPRT_TRGT_AGE_LMT_YN !== 'N') return null;
  // 0~34는 34세 이하다. 끝이 19보다 작으면 아이 나이라(부모급여 0~1) 낼 사람의 나이로 옮기지 않는다
  const from = lo >= 13 && lo < 100 ? lo : null, to = hi >= 19 && hi < 100 && hi > lo ? hi : from !== null && hi > lo && hi < 19 ? hi : null;
  return from === null && to === null ? null : [from, to];
}
/** 내는 사람이 쓰는 글 */
const ESSAY = /계획서|자기\s?소개|자소서|에세이|포트폴리오|지원\s?동기|기획서|제안서/;
/** 서류가 안 적혀 있어도 글로 뽑는 모집 */
const PICKED = /창작|창업|스타트업|서포터즈|특사단|리포터|커뮤니티 활동|입주기업|아이디어|공모|경진|어울림/;
/** 신청서만 내면 되는 정책인가 — 신청 방법, 제출 서류, 심사 방법에 쓰는 글이 없다 */
const formOnly = (p: YouthPolicy): boolean => !ESSAY.test(`${p.SBMSN_DCMNT_CN ?? ''} ${p.PLCY_APLY_MTHD_CN ?? ''} ${p.SRNG_MTHD_CN ?? ''}`) && !PICKED.test(p.PLCY_NM ?? '');
const only = (s: string | undefined) => { const v = (s ?? '').split(/[,|]/).map((x) => x.trim()).filter(Boolean); return v.length && !v.some((x) => x === '제한없음' || x === '기타') ? v.join(', ') : null; };

const BLANK = /^(?:[-○◦ㅇ·\s]*(?:해당\s?(?:사항\s?)?없음|없음|미정|별도\s?문의|제한\s?없음)?[-.\s]*)$/;
/** 쉼표 뒤 한 칸(§102). 천 단위 쉼표는 그대로 */
const comma = (s: string) => s.replace(/([가-힣)①-⑳]),(?=[^\s\d…])|([^\d\s]),(?=\d)/g, (_, a: string | undefined, b: string | undefined) => `${a ?? b}, `);
const lines = (s: string | undefined): string[] => clean(s).split(/\r?\n/).map((l) => l.replace(/^[\s○◦●ㅇ□■▪▸•·❍*-]+/, '').replace(/\s+/g, ' ').trim()).map(comma).filter((l) => l && !BLANK.test(l) && isClean(l));
const part = (head: string, s: string | undefined) => { const got = lines(s); return got.length ? [`## ${head}`, ...got] : []; };

/** 설명 칸과 지원 내용 칸에 같은 글을 넣은 정책은 한 번만 보인다(§115) */
const once = (intro: string[], support: string[]): string[] => (intro.length && intro.every((l) => support.includes(l)) ? support : [...intro, ...support]);

export function youthFields(p: YouthPolicy): YouthFields {
  const at = live(p), a = age(p), raw = clean(p.PLCY_NM).replace(/\s+/g, ' ').trim();
  const job = only(p.EMPM_STTS_NM), school = only(p.QLFC_ACBG_NM), wed = only(p.MRG_STTS_NM);
  // 안 살아도 되는 길이 있으면 사는 곳으로 안 맞음을 내지 않고 원문을 보게 한다
  const free = !!at.quote && elsewhere(p);
  const quote = [a && (a[0] === null ? `연령 ${a[1]}세 이하` : a[1] === null ? `연령 ${a[0]}세 이상` : `연령 ${a[0]}~${a[1]}세`), at.quote && (free ? `${at.quote}(아니어도 되는 경우 있음)` : at.quote), school && `학력 ${school}`, job && `취업 ${job}`, wed].filter(Boolean).join(' · ') || null;
  // 이름만으로 어디 정책인지 모르면 기업마당처럼 [경남]을 앞에 단다. 같은 이름의 지역 정책이 열 개 넘게 나란히 선다
  const known = at.region && (raw.includes(at.region) || (at.city && raw.includes(at.city.replace(/[시군구]$/, ''))) || /^\s*\[/.test(raw));
  const name = at.region && !known ? `[${at.region}] ${raw}` : raw;
  const student = !!school && school.split(', ').every((x) => /^(?:대학 재학|석·박사)$/.test(x));
  const founder = !!job && job.split(', ').every((x) => /창업자|자영업/.test(x));
  const constraints: Constraints = { minAge: a?.[0] ?? null, maxAge: a?.[1] ?? null, studentOnly: student, region: free ? null : at.region, ...(at.regions && !free ? { regions: at.regions } : {}), business: founder ? ['예비창업', '사업자'] : null, open: false, ...(at.city || free ? { unsure: true } : {}) };
  const org = clean(p.SPRVSN_INST_CD_NM).replace(/\s+/g, ' ').trim(), town = at.city ?? (at.region ? (p.STDG_NM ?? '').split(/\s+/)[0]! : null);
  const organizer = !org ? null : town && /(?:과|팀|관|처|담당관)$/.test(org) && !/[시도군구부처청원]\s|재단|공사|공단|대학교|부$/.test(org) ? `${town} ${org}` : org;
  return { name, organizer, eligibilityQuote: quote, constraints, tags: tagsFor(quote ?? '', raw, constraints).filter((t) => t !== '누구나'), ...(formOnly(p) ? { formOnly: true as const } : {}),
    lines: [...once(lines(p.PLCY_EXPLN_CN), part('지원 내용', p.PLCY_SPRT_CN)), ...part('신청 자격', p.ADD_APLY_QLFC_CND_CN), ...part('신청 방법', p.PLCY_APLY_MTHD_CN), ...part('제출 서류', p.SBMSN_DCMNT_CN)] };
}

const plain = (s: string) => s.replace(/20\d{2}\s*년?도?/g, '').replace(/[^0-9a-zA-Z가-힣]/g, '').replace(/(?:지원|사업)+$/, '');
const placesOf = (p: YouthPolicy): string[] => [...new Set((p.STDG_NM ?? '').split(',').map((s) => s.trim()).filter(Boolean))].sort();
/** 전국 정책은 올릴 때마다 시군 목록이 조금씩 달라서 한 말로 모은다 */
const area = (p: YouthPolicy): string => { const at = placesOf(p), l = live(p); return at.length && !l.region && !l.regions ? '전국' : at.join(','); };
export const youthKey = (p: YouthPolicy): string => `${plain(clean(p.PLCY_NM))}|${area(p)}`;
const head = (p: YouthPolicy): string => (p.SPRVSN_INST_CD_NM ?? '').split(/\s+/)[0]!;
/** 꼬리표, 해, 괄호 설명, 「50%」 같은 말을 뗀 이름 */
const loose = (s: string): string => plain(clean(s).replace(/^\s*[[(][^\])]*[\])]/, ' ').replace(/\([^)]*\)|\d+%|(?:^|\s)\d{2}년/g, ' ')).replace(/(?:지원|사업|모집|운영|공고|참여자)+$/, '');
const aside = (s: string): string => /.\(([^)]*)\)/.exec(clean(s))?.[1] ?? '';
/** 이름이 사실상 같은가. 괄호 설명이 둘 다 있고 다르면 다른 사업이다(고용이음 지원금의 비자발적 퇴사와 이·전직) */
const alike = (a: string, b: string): boolean => { const [x, y] = [aside(a), aside(b)]; return loose(a).length >= 6 && loose(a) === loose(b) && (!x || !y || x === y); };
const seenAt = new WeakMap<YouthPolicy, Live>();
/** live를 한 번만 — 새 정책 하나를 열린 공고 수천 개와 견준다 */
const where = (p: YouthPolicy): Live => { const o = seenAt.get(p) ?? live(p); seenAt.set(p, o); return o; };
/** 다른 사이트가 이름 끝에 붙이는 말(「지원계획 공고」, 「참여기업 모집 공고」, 위비티의 「분야 : 기타」) */
const TAIL = /(?:참여\s?(?:기업|자|청년)|지원\s?계획|시행\s?계획|상시|\s|모집|공고|안내)+$/;
const core = (s: string, town: string | null): string => {
  const t = clean(s).replace(/\s*분야\s*:.*$/, '').replace(/^\s*[[(][^\])]*[\])]/, ' ').replace(TAIL, '');
  return loose(town ? t.replace(new RegExp(`${town}|(?<![가-힣])${town.slice(0, -1)}(?=\\s)`, 'g'), ' ') : t);
};
const yearOf = (s: string): string | undefined => /20\d{2}(?=\s*년)/.exec(s)?.[0];
/** 이름만으로는 어느 시도인지 모르는 시군구 */
const TWICE = /구$|^(?:광주시|고성군)$/;
/** 다른 곳에서 와서 이미 실린 공고와 같은 정책인가. 사는 곳까지 같을 때만. 시군 정책은 그 시군 이름이 공고 이름에 있어야 한다(같은 이름의 사업을 시군마다 따로 받는다, AC-105-17) */
export const already = (p: YouthPolicy, l: { name: string; constraints: Constraints }): boolean => {
  const c = l.constraints;
  if (c.regions || c.unsure) return false;
  const at = where(p);
  if (at.regions || (c.region ?? at.region) !== at.region || (!at.city && at.region !== (c.region ?? null)) || (at.city && !l.name.includes(at.city))) return false;
  const name = p.PLCY_NM ?? '', [x, y] = [yearOf(clean(name)), yearOf(l.name)];
  if (x && y && x !== y) return false;
  // 전국 정책은 꼬리말까지 떼어 견주지 않는다 — 수행기관마다 따로 모집한다(청년일자리도약장려금)
  if (!at.city) return alike(name, l.name) || (!!at.region && core(name, null).length >= 6 && core(name, null) === core(l.name, null) && aside(name) === aside(l.name));
  return (!!c.region || !TWICE.test(at.city)) && core(name, at.city).length >= 4 && core(name, at.city) === core(l.name, at.city);
};
/** 같은 기관이 이름과 신청 방법 글까지 같은 사업을 더 넓은 지역으로 또 올린 것(광주로 올린 뒤 전남·광주로 다시 올림) */
const covers = (big: YouthPolicy, small: YouthPolicy): boolean => {
  if (head(big) !== head(small)) return false;
  const [a, b] = [big, small].map((p) => plain(clean(p.PLCY_NM)).replace(/청년층?/g, '')) as [string, string], way = [big, small].map((p) => clean(p.PLCY_APLY_MTHD_CN).replace(/\s+/g, '').slice(0, 90));
  return (a.includes(b) || b.includes(a)) && way[0]!.length >= 30 && (way[0]!.includes(way[1]!.slice(5, 60)) || way[1]!.includes(way[0]!.slice(5, 60))) && new Set(placesOf(big)).isSupersetOf(new Set(placesOf(small)));
};
/** 같은 정책 가운데 버릴 번호 — 나중에 고친 것을 남긴다. 지역이 더 넓은 사본이 있으면 넓은 것을 남긴다 */
export function sameYouth(list: readonly YouthPolicy[]): Set<string> {
  const best = new Map<string, YouthPolicy>(), out = new Set<string>();
  for (const p of list) {
    const k = youthKey(p), b = best.get(k);
    if (!b) { best.set(k, p); continue; }
    const later = (p.LAST_MDFCN_DT ?? '') > (b.LAST_MDFCN_DT ?? '');
    out.add((later ? b : p).DOCID!);
    if (later) best.set(k, p);
  }
  const left = [...best.values()];
  const old = (a: YouthPolicy, b: YouthPolicy) => (a.LAST_MDFCN_DT ?? '') < (b.LAST_MDFCN_DT ?? '') || (a.LAST_MDFCN_DT === b.LAST_MDFCN_DT && a.DOCID! < b.DOCID!);
  for (const a of left) if (left.some((b) => b !== a && !out.has(b.DOCID!) && area(a) === area(b) && old(a, b) && alike(a.PLCY_NM ?? '', b.PLCY_NM ?? ''))) out.add(a.DOCID!);
  for (const s of left) for (const b of left) if (b !== s && placesOf(b).length > placesOf(s).length && covers(b, s)) out.add((area(b) === '전국' && /[시도]$/.test(head(b)) ? b : s).DOCID!); // 시도가 전국으로 잘못 고른 것은 지역을 제대로 적은 쪽을 남긴다
  return out;
}

const NAMED = /^(?:\s*[[(「]\s*)?(?:20\d{2}\s*년?도?\s*)?/;
/** 등록한 사람이 지역 칸을 잘못 고른 것을 이름으로 바로잡는다(12/28: 서산시 정책 14개가 태안군으로 올라와 있다). 같은 시도 안에서만 */
export function placed(list: readonly YouthPolicy[]): YouthPolicy[] {
  const towns = new Map<string, Set<string>>();
  for (const p of list) for (const at of placesOf(p)) { const [a, b] = at.split(/\s+/); if (a && b && a !== b && !a.startsWith(b.slice(0, 2))) (towns.get(a) ?? towns.set(a, new Set()).get(a)!).add(b); }
  const said = (p: YouthPolicy): string | null => {
    const sido = new Set(placesOf(p).map((s) => s.split(/\s+/)[0]!));
    if (sido.size !== 1) return null;
    const a = [...sido][0]!, name = clean(p.PLCY_NM).replace(NAMED, '');
    const b = [...(towns.get(a) ?? [])].find((t) => name.startsWith(t) || (t.length >= 3 && new RegExp(`^${t.slice(0, -1)}\\s?청년`).test(name)));
    return b ? `${a} ${b}` : null;
  };
  // 이름에 지역이 없으면, 같은 칸에 같은 부서로 올린 정책이 모두 다른 시군 이름일 때 그 시군이다
  const dept = new Map<string, Set<string>>(), key = (p: YouthPolicy) => `${p.STDG_NM}|${p.SPRVSN_INST_CD_NM}`;
  for (const p of list) if (placesOf(p).length === 1 && /^\S+$/.test(p.SPRVSN_INST_CD_NM ?? '')) { const s = said(p); if (s) (dept.get(key(p)) ?? dept.set(key(p), new Set()).get(key(p))!).add(s); }
  return list.map((p) => {
    const at = placesOf(p), by = dept.get(key(p)), to = said(p) ?? (at.length === 1 && by?.size === 1 ? [...by][0]! : null);
    return !to || (at.length === 1 && (at[0] === to || at[0]!.startsWith(`${to} `))) ? p : { ...p, STDG_NM: to };
  });
}

/** 그곳에 안 살아도 되는 길이 원문에 있는가 — 그곳 학교, 기업, 면접이거나, 부모가 살거나, 이제 옮겨 오는 사람(12/28: 258개를 읽어 12개) */
const ELSEWHERE = /소재(?:의|한)?\s*(?:대학|학교)[^.○※]{0,20}(?:재학|재\s?\(휴\)|출신|졸업)|소재\s*기업\s*면접|에\s*소재\s*(?:한\s*)?중소기업|부\s*또는\s*모가\s[^.]{0,30}거주|거주\s?\(예정\)|거주\s*또는\s*전입|(?:으로|로)\s*전입\s?오는|전까지\s[^.]{0,12}전입을?\s*완료|방문하는\s*청년/;
export const elsewhere = (p: YouthPolicy): boolean => ELSEWHERE.test([p.PLCY_EXPLN_CN, p.PLCY_SPRT_CN, p.ADD_APLY_QLFC_CND_CN, p.PTCP_PRP_TRGT_CN, p.ETC_MTTR_CN].map((s) => clean(s).replace(/\s+/g, ' ')).join(' / '));

/** §115 — 이미 실린 온통청년 정책 가운데 내용이 빈 것의 글. 새 정책은 들어올 때 youthLines가 넣는다 */
export function youthBodies(urls: readonly string[], list: readonly YouthPolicy[], idOf: (url: string) => string | null): Map<string, string[]> {
  const byId = new Map(list.map((p) => [p.DOCID, p]));
  return new Map(urls.flatMap((u) => { const p = byId.get(idOf(u) ?? ''), got = p ? youthFields(p).lines : []; return got.length ? [[u, got] as const] : []; }));
}
