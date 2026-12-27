// SPEC §85 AC-85-10 — 온통청년에서 처음 들어오는 상시 정책은 신청 근거가 있을 때만 싣는다. 순수.
// 신청기간 칸의 「상시」는 등록한 사람이 대충 고른 값이라 근거가 아니다(건립사업, 통계 작성도 상시로 올라온다).
import { eventPast, windowPast, youthClosedQuote } from './rolling-closed-lib.ts';

export type YouthPolicy = { DOCID?: string; PLCY_NM?: string; APLY_PRD_SE_CD?: string; PLCY_EXPLN_CN?: string; PLCY_SPRT_CN?: string; PLCY_APLY_MTHD_CN?: string; ADD_APLY_QLFC_CND_CN?: string; APLY_URL_ADDR?: string; REF_URL_ADDR1?: string; REF_URL_ADDR2?: string };
/** open = 신청 근거 있음 · org = 대학이나 기관이 내는 사업 · none = 신청할 것이 없는 사업 · ended = 끝남 · unknown = 근거를 못 찾음. open만 싣는다 */
export type ApplyKind = 'open' | 'org' | 'none' | 'ended' | 'unknown';
export type ApplyVerdict = { kind: ApplyKind; quote: string };

const flat = (s: string | undefined) => (s ?? '').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
const EMPTY = /^(?:해당\s?(?:사항\s?)?없음|없음|미정|[\s\-.·○]*)$/;
/** 개인이 아니라 대학, 학교, 지자체가 내는 것 */
const ORG = /개인\s?신청\s?불가|컨소시엄|학교별 신청서|전국 대학 신청|관내 학교로|기관에서 공문|대상 공모를 통해|사업계획\s?(?:승인|수립)|협의 요청|대학-지자체|(?:도내|관내|수행|참여|지원)\s?대학(?:이|별|에서)|대학별\s(?:추후|참가)|사업\s?대상\s?:\s?[^.※]{0,20}대학?교?,|교부신청서/;
/** 아직 받지 않는 것 */
const LATER = /추후|(?:공고|시행|추진|모집|접수)\s?(?:할\s)?예정|상세 공고를 확인|시행 목표|공석 발생|공실\s?발생|공고가 뜨면|모집\s시\s|\d{4}년 이후|별도\s?공고/;
const ACT = /신청|접수|가입|예약|제출|방문|등록|응모|청구|송부|후\s지원|직접\s?지원|선착순\s?지원|공개모집/;
/** 신청 방법 칸에 신청하는 곳만 적은 것(「(온라인) 정부24」). 참고, 문의, 상이가 붙으면 근거로 보지 않는다 */
const PLACE = /온라인|정부24|고용24|복지로|주민센터|복지센터|홈페이지|누리집|플랫폼|포털|정보망|https?:\/\//, ASIDE = /참고|참조|확인|문의|상이|고시|입학|게시|공지|공개/;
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
  return ACT.test(t) || (PLACE.test(t) && !ASIDE.test(t)) ? { kind: 'open', quote } : null;
}

const LABEL = /(?:(?:신청|접수)\s?(?:시기 및 )?(?:방법|절차)(?: 및 절차)?|지원\s?절차)/g;
const NEXT = /\s(?:운영기관명?|신청사이트|담당자|담당부서|문의처?|지원대상|지원내용|구비서류|제출서류)(?=[\s:：]|$)/;
const WAY = /방문|온라인|우편|이메일|누리집|홈페이지|사이트|복지로|정부24|센터|보건소|부서|시군|시기\s*(?:연중|상시)/;
/** 주관 기관 쪽에서 신청방법, 접수방법 칸을 읽는다. 메뉴 글이 걸리지 않게 바로 뒤에 신청하는 길이 있어야 한다 */
export function readPage(text: string): ApplyVerdict | null {
  for (const m of text.matchAll(LABEL)) {
    const raw = text.slice(m.index + m[0].length, m.index + m[0].length + 200), stop = NEXT.exec(raw);
    const value = flat(stop ? raw.slice(0, stop.index) : raw).replace(/^[:：\-\s]+/, '');
    if (ORG.test(value)) return { kind: 'org', quote: `${m[0]} ${value.slice(0, 100)}` };
    if (WAY.test(value.slice(0, 90)) && !LATER.test(value.slice(0, 90))) return { kind: 'open', quote: `${m[0]} ${value.slice(0, 100)}` };
  }
  return null;
}
/** 상담을 해 주는 사업은 신청서 대신 상담 전화가 근거다 */
export const readCounsel = (text: string): string | null => /상담[^.]{0,60}(?:전화|☎)\s*[:：]?\s*0\d{1,2}[-)]\s?\d{3,4}-\d{4}/.exec(text)?.[0] ?? null;

/** 이름만으로 신청할 것이 없는 사업 */
const NOTHING = /(?:건립|조성|구축|실태조사|통계|통계\s?작성|홍보|소식지|고도화|유지보수|연구용역)(?:[\s·]?(?:사업|추진|작성|운영))?(?:\s*[('‘「].*)?$/;
const PORTAL_APPLY = /(?:정부24|고용24|복지로|포털|누리집|홈페이지|https?:\/\/).{0,60}?(?:신청|접수)(?!\s?(?:없|불필요))/;
const ORG_TARGET = /(?:사업\s?(?:대상|주체)|참여 대학)\)?\s*[:：]?\s*[^,.]{0,20}대(?:학교?)?[,)(\s]|대학\s?\d+개교|\d+개\s?대학|수행대학|대학부설연구소/;

/** pages = 걸린 주관 기관 쪽의 글(첫 화면은 넣지 않는다). null이면 못 읽은 쪽 */
export function judgeApply(p: YouthPolicy, pages: readonly (string | null)[], today: string): ApplyVerdict {
  const name = flat(p.PLCY_NM), body = `${flat(p.PLCY_EXPLN_CN)} ${flat(p.PLCY_SPRT_CN)} ${flat(p.ADD_APLY_QLFC_CND_CN)}`;
  const over = youthClosedQuote(p.APLY_PRD_SE_CD) ?? eventPast(p.PLCY_EXPLN_CN ?? '', today);
  if (over) return { kind: 'ended', quote: over };
  const own = readMethod(p.PLCY_APLY_MTHD_CN);
  // 이름이 건립, 통계, 홍보 같은 사업은 신청 방법 글보다 이름을 먼저 본다(이메일 접수, 홈페이지 게시는 기관끼리 하는 일).
  // 신청하는 누리집과 신청이 함께 적힌 것(「고용24를 통해 신청」)만 근거로 본다
  if (NOTHING.test(name)) return own?.kind === 'open' && PORTAL_APPLY.test(flat(p.PLCY_APLY_MTHD_CN)) ? own : { kind: 'none', quote: own && own.kind !== 'open' ? own.quote : name };
  if (own) return own;
  const read = pages.filter((t): t is string => t !== null);
  for (const t of read) {
    const past = windowPast(t, today);
    if (past) return { kind: 'ended', quote: past };
    const v = readPage(t) ?? (/상담/.test(body) && readCounsel(t) ? { kind: 'open' as const, quote: readCounsel(t)! } : null);
    if (v) return v;
  }
  const org = ORG_TARGET.exec(body);
  if (org) return { kind: 'org', quote: body.slice(Math.max(0, org.index - 20), org.index + 80) };
  return { kind: 'unknown', quote: read.length < pages.length ? '주관 기관 쪽을 못 읽음' : '신청 방법이 어디에도 없음' };
}

/** 사람이 원문에서 신청하는 곳을 확인한 정책(data/youth-apply.jsonl). until이 지나면 근거가 아니다 */
export type YouthConfirmed = { id: string; quote: string; source: string; checkedAt: string; until?: string };
export const readConfirmed = (jsonl: string, today: string): Map<string, YouthConfirmed> =>
  new Map(jsonl.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as YouthConfirmed).filter((c) => !c.until || c.until >= today).map((c) => [c.id, c]));
