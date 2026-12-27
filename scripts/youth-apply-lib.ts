// SPEC §85 AC-85-10 — 온통청년에서 처음 들어오는 상시 정책은 신청 근거가 있을 때만 싣는다. 순수.
// 신청기간 칸의 「상시」는 등록한 사람이 대충 고른 값이라 근거가 아니다(건립사업, 통계 작성도 상시로 올라온다).
import { eventPast, windowPast, youthClosedQuote, youthTermPast } from './rolling-closed-lib.ts';

export type YouthPolicy = { DOCID?: string; PLCY_NM?: string; APLY_PRD_SE_CD?: string; PLCY_EXPLN_CN?: string; PLCY_SPRT_CN?: string; PLCY_APLY_MTHD_CN?: string; SRNG_MTHD_CN?: string; SBMSN_DCMNT_CN?: string; BIZ_PRD_BGNG_YMD?: string; BIZ_PRD_END_YMD?: string; APLY_PRD_BGNG_YMD?: string; APLY_PRD_END_YMD?: string; SPRT_TRGT_AGE_LMT_YN?: string; SPRT_TRGT_MIN_AGE?: string; SPRT_TRGT_MAX_AGE?: string; STDG_NM?: string; MRG_STTS_NM?: string; EMPM_STTS_NM?: string; QLFC_ACBG_NM?: string; SPRVSN_INST_CD_NM?: string; LAST_MDFCN_DT?: string; ADD_APLY_QLFC_CND_CN?: string; APLY_URL_ADDR?: string; REF_URL_ADDR1?: string; REF_URL_ADDR2?: string };
/** open = 신청 근거 있음 · org = 대학이나 기관이 내는 사업 · none = 신청할 것이 없는 사업 · ended = 끝남 · later = 아직 안 열림 · unknown = 근거를 못 찾음. open만 싣는다 */
export type ApplyKind = 'open' | 'org' | 'none' | 'ended' | 'later' | 'unknown';
export type ApplyVerdict = { kind: ApplyKind; quote: string };

const flat = (s: string | undefined) => (s ?? '').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
const EMPTY = /^(?:해당\s?(?:사항\s?)?없음|없음|미정|[\s\-.·○]*)$/;
/** 개인이 아니라 대학, 학교, 지자체가 내는 것 */
const ORG = /개인\s?신청\s?불가|컨소시엄|학교별 신청서|전국 대학 신청|관내 학교로|기관에서 공문|대상 공모를 통해|사업계획\s?(?:승인|수립)|공문|특성화고 수요조사|수행대학|국가별|사업제안|계획제출|협의 요청|대학-지자체|(?:도내|관내|수행|참여|지원)\s?대학(?:이|별|에서)|대학별\s(?:추후|참가)|사업\s?대상\s?:\s?[^.※]{0,20}대학?교?,|교부신청서/;
/** 아직 받지 않는 것 */
const LATER = /추후|(?:공고|시행|추진|모집|접수)\s?(?:할\s)?예정|상세 공고를 확인|시행 목표|공석 발생|공실\s?발생|공고가 뜨면|모집\s?공고|공고문?\s?(?:확인|게시|및)|공고에 따라|공고를 통한|공고\s?시\s|공모\s?(?:확인|시\s)|별도 안내|누리집 게재|신청\s?사이트\s?참조|(?:신청|모집)\s?(?:기간|일정)[^.]{0,12}상이|매\s?년[^.]{0,16}(?:분기|상이)|시기\s?(?:\d{4}\.\s?)?\d{1,2}(?:~\d{1,2})?월\s?중|모집\s시\s|\d{4}년 이후|별도\s?(?:공고|모집)|결원\s?시|정기\s?모집/;
const ACT = /신청|접수|가입|예약|제출|방문|등록|응모|청구|송부|후\s지원|직접\s?지원|선착순\s?지원|공개모집/;
/** 신청 방법 칸에 신청하는 곳만 적은 것(「(온라인) 정부24」). 참고, 문의, 상이가 붙으면 근거로 보지 않는다 */
const PLACE = /온라인|정부24|고용24|복지로|주민센터|복지센터|홈페이지|누리집|플랫폼|포털|정보망|https?:\/\//, ASIDE = /참고|참조|확인|문의|상이|고시|입학|게시|공지|공개/;
/** 어디에 내는지 — 「선착순 지원」「입주신청서 제출」만으로는 낼 곳을 모른다 */
const WHERE = /누리집|홈페이지|사이트|플랫폼|정보망|포털|정부24|복지로|고용\s?24|워크넷|민원24|방문|우편|팩스|메일|전화|유선|은행|지점|재단|공단|진흥원|기업마당|센터|주민|읍|면사무소|구청|시청|군청|도청|보건소|[가-힣]과(?=[\s에(,)]|$)|앱|APP|어플|폼|QR|온라인|https?:|www\.|@/i;
/** 신청이 없다고 적은 것(「별도 신청 없음」「신청 불필요」). 신청이라는 낱말이 있어도 근거가 아니다 */
const NO_ACT = /(?:별도\s?)?(?:신청|접수)\s?(?:절차\s?)?(?:없음|없이|없습니다|불필요|필요\s?없|하지\s?않|안\s?함|대상\s?아님)/g;
/** 신청 방법 글 하나를 읽는다. 문의처나 「별도 문의」만 있으면 근거가 아니다 */
export function readMethod(text: string | undefined): ApplyVerdict | null {
  const t = flat(text), quote = t.slice(0, 120);
  if (EMPTY.test(t)) return null;
  // 「방문 신청 불필요, 온라인 신청」처럼 다른 신청 길이 남으면 아래에서 읽는다
  const rest = t.replace(NO_ACT, ' ');
  if (rest !== t && !ACT.test(rest)) return { kind: 'none', quote };
  if (ORG.test(t)) return { kind: 'org', quote };
  if (LATER.test(t)) return { kind: 'unknown', quote };
  if (!ACT.test(t.replace(/(?:누리집|홈페이지|사이트)\s?방문/g, '홈페이지')) && !(PLACE.test(t) && !ASIDE.test(t))) return null;
  return WHERE.test(t) ? { kind: 'open', quote } : null; // 낼 곳이 없으면 기관 쪽에서 찾는다
}

const LABEL = /(?:(?:신청|접수)\s?(?:시기 및 )?(?:방법|절차)(?: 및 절차)?|지원\s?절차)/g;
const NEXT = /\s(?:운영기관명?|신청사이트|신청\s?사이트|심사 및 발표|신청절차|담당자|담당부서|문의처?|지원대상|지원내용|구비서류|제출서류)(?=[\s:：]|$)/;
const WAY = /방문|온라인|우편|이메일|누리집|홈페이지|사이트|복지로|정부24|센터|보건소|부서|시군|시기\s*(?:연중|상시)/;
/** 신청방법이라는 낱말 뒤에 붙은 기관 누리집의 메뉴 글 */
const MENU = /관할관서찾기|서식민원|사용방법|종합민원|자주\s?찾는|일반현황|운영상황|도로명주소|온라인공문|고충민원|심의 및 결과|서비스 안내 /;
/** 「신청시기 : 2024. 2. 26. ~ 2025. 2. 25.」처럼 칸 안의 기간이 모두 지났는가 */
const shutBy = (value: string, today: string): boolean => {
  const ends = [...value.matchAll(/~\s*(20\d{2})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})/g)].map((m) => `${m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}`);
  return !!today && ends.length > 0 && ends.every((e) => e < today);
};
/** 주관 기관 쪽에서 신청방법, 접수방법 칸을 읽는다. 메뉴 글이 걸리지 않게 바로 뒤에 신청하는 길이 있어야 한다 */
export function readPage(text: string, today = ''): ApplyVerdict | null {
  for (const m of text.matchAll(LABEL)) {
    const raw = text.slice(m.index + m[0].length, m.index + m[0].length + 200), stop = NEXT.exec(raw);
    const value = flat(stop ? raw.slice(0, stop.index) : raw).replace(/^[:：\-\s]+/, '');
    if (ORG.test(value)) return { kind: 'org', quote: `${m[0]} ${value.slice(0, 100)}` };
    const last = shutBy(value, today);
    if (last) return { kind: 'ended', quote: `${m[0]} ${value.slice(0, 100)}` };
    if (WAY.test(value.slice(0, 90)) && (ACT.test(value.slice(0, 130)) || /방\s?법\s*[:：(]?\s*(?:온라인|오프라인|방문|[가-힣]{2,12}(?:\s[가-힣]{2,12}){0,2}센터)/.test(`${m[0]} ${value}`)) && !MENU.test(value.slice(0, 60)) && !LATER.test(value.slice(0, 90))) return { kind: 'open', quote: `${m[0]} ${value.slice(0, 100)}` };
  }
  return null;
}
/** 상담을 해 주는 사업은 신청서 대신 상담 전화가 근거다 */
export const readCounsel = (text: string): string | null => /상담[^.]{0,60}(?:전화|☎)\s*[:：]?\s*0\d{1,2}[-)]\s?\d{3,4}-\d{4}/.exec(text)?.[0] ?? null;

/** 이름만으로 신청할 것이 없는 사업 */
const NOTHING = /(?:건립|조성|구축|실태조사|통계|통계\s?작성|홍보|소식지|고도화|유지보수|연구용역)(?:[\s·]?(?:사업|추진|작성|운영))?(?:\s*[('‘「].*)?$/;
/** 저절로 들어지는 보험, 위원회와 모임, 누리집과 건물을 꾸리는 사업 — 신청이라는 말이 있어도 그 안의 이야기다(§105). 상담해 주는 센터는 신청하는 길이 적혀 있으면 싣는다(12/27 사람이 둔 것) */
const FACILITY = /(?:상해|배상책임)\s?보험|(?:위원회|네트워크|참여단|협의체|간담회)(?:\s|$|[(·])|위원 (?:확대|위촉)|참여 확대|(?:플랫폼|포털|정보통)\s?(?:조성|구축|설치)?\s?(?:및\s?)?(?:운영|지원)(?:\s?(?:사업|지원))*$|(?:기숙사|타운|공간|나눔터)\s?(?:조성|확충)/;
/** 날짜 없이 올라온 한 번짜리 행사 — 이미 지났는지 알 수 없다 */
const ONCE = /축제|페스티벌|한마당|기념행사|컨퍼런스|박람회|캠프|강좌|강습|특강|현직자|교육생 모집|경진대회|경기대회|스포츠 행사/;
const PORTAL_APPLY = /(?:정부24|고용24|복지로|포털|누리집|홈페이지|https?:\/\/).{0,60}?(?:신청|접수)(?!\s?(?:없|불필요))/;
const ORG_TARGET = /(?:사업\s?(?:대상|주체)|참여 대학)\)?\s*[:：]?\s*[^,.]{0,20}대(?:학교?)?[,)(\s]|대학\s?\d+개교|\d+개\s?대학|수행대학|대학부설연구소/;

export const NO_WAY = '신청 방법이 어디에도 없음';
/** 이름의 알맹이 — 해, 꼬리표, 지역 괄호, 끝의 지원·사업·운영을 뗀다 */
const core = (s: string) => s.replace(/\[[^\]]*\]|\([^)]*\)|20\d{2}년?도?/g, ' ').replace(/(?:\s*(?:지원|사업|운영|추진|서비스|안내))+\s*$/, '').replace(/[^0-9a-zA-Z가-힣]/g, '');
/** 여러 정책이 같이 쓰는 쪽에서 그 사업 이름 바로 뒤의 글만. 이름이 없으면 빈 글(남의 신청 방법을 근거로 읽지 않게) */
export const nearName = (text: string, name: string): string => {
  const c = core(name);
  if (c.length < 3) return '';
  return [...text.matchAll(new RegExp([...c].join('[^0-9a-zA-Z가-힣]*'), 'g'))].map((m) => text.slice(m.index, m.index + 700)).join(' … ');
};
/** 같은 기관이 같은 사업을 나중에 다시 올려 마감으로 적었으면 옛 「상시」 줄도 끝난 것이다(청년온가 재공고, 인천 구별 청년월세) */
export const shutTwin = (p: YouthPolicy, list: readonly YouthPolicy[]): string | null => {
  const way = flat(p.PLCY_APLY_MTHD_CN).slice(0, 40), c = core(flat(p.PLCY_NM));
  if (p.APLY_PRD_SE_CD !== '상시' || way.length < 15 || c.length < 3) return null;
  const t = list.find((x) => x.APLY_PRD_SE_CD === '마감' && x.DOCID! > p.DOCID! && x.SPRVSN_INST_CD_NM === p.SPRVSN_INST_CD_NM && core(flat(x.PLCY_NM)) === c && flat(x.PLCY_APLY_MTHD_CN).startsWith(way));
  return t ? `나중에 올라온 같은 사업이 마감: ${flat(t.PLCY_NM)}(${t.DOCID})` : null;
};
/** pages = 걸린 주관 기관 쪽의 글(첫 화면은 넣지 않는다). null이면 못 읽은 쪽 */
export function judgeApply(p: YouthPolicy, pages: readonly (string | null)[], today: string): ApplyVerdict {
  const name = flat(p.PLCY_NM), body = `${flat(p.PLCY_EXPLN_CN)} ${flat(p.PLCY_SPRT_CN)} ${flat(p.ADD_APLY_QLFC_CND_CN)}`;
  const over = youthClosedQuote(p.APLY_PRD_SE_CD) ?? eventPast(p.PLCY_EXPLN_CN ?? '', today);
  if (over) return { kind: 'ended', quote: over };
  const method = flat(p.PLCY_APLY_MTHD_CN), always = p.APLY_PRD_SE_CD === '상시';
  const term = youthTermPast(p, today);
  if (term) return { kind: 'ended', quote: term };
  const shut = windowPast(method, today) ?? eventPast(method, today);
  if (shut) return { kind: 'ended', quote: shut };
  const own = readMethod(p.PLCY_APLY_MTHD_CN);
  if (FACILITY.test(name)) return { kind: 'none', quote: name };
  if (always && ONCE.test(name)) return { kind: 'unknown', quote: `날짜 없는 행사: ${name}` };
  // 이름이 건립, 통계, 홍보 같은 사업은 신청 방법 글보다 이름을 먼저 본다(이메일 접수, 홈페이지 게시는 기관끼리 하는 일).
  // 신청하는 누리집과 신청이 함께 적힌 것(「고용24를 통해 신청」)만 근거로 본다
  if (NOTHING.test(name)) return own?.kind === 'open' && PORTAL_APPLY.test(flat(p.PLCY_APLY_MTHD_CN)) ? own : { kind: 'none', quote: own && own.kind !== 'open' ? own.quote : name };
  if (own) return own;
  const read = pages.filter((t): t is string => t !== null);
  for (const t of read) {
    const past = windowPast(t, today);
    if (past) return { kind: 'ended', quote: past };
    const v = readPage(t, today) ?? (/상담/.test(body) && readCounsel(t) ? { kind: 'open' as const, quote: readCounsel(t)! } : null);
    if (v) return v;
  }
  const org = ORG_TARGET.exec(body);
  if (org) return { kind: 'org', quote: body.slice(Math.max(0, org.index - 20), org.index + 80) };
  return { kind: 'unknown', quote: read.length < pages.length ? '주관 기관 쪽을 못 읽음' : NO_WAY };
}

/** 사람이 원문에서 신청하는 곳을 확인한 정책(data/youth-apply.jsonl). until이 지나면 근거가 아니다 */
export type YouthConfirmed = { id: string; quote: string; source: string; checkedAt: string; until?: string };
export const readConfirmed = (jsonl: string, today: string): Map<string, YouthConfirmed> =>
  new Map(jsonl.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as YouthConfirmed).filter((c) => !c.until || c.until >= today).map((c) => [c.id, c]));
