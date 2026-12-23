// SPEC §65 — 원 사이트 마감 칸의 연도 오기 찾기. 순수.
// 12/22 웹 검수: 올린 사람이 마감 연도를 한 해 뒤로 적어(「2027.11.16」, 본문 「2026. 10. 21. ~ 11. 16.」) 끝난 공고가 「낼 수 있어요」로 보였다.
const D = '(?:(20\\d{2}|[\'’‘]?\\d{2})\\s*(?:[.\\-/]|년)\\s*)?(\\d{1,2})\\s*(?:[.\\-/]|월)\\s*(\\d{1,2})(?!\\d)';
const DATE = new RegExp(`(?<![\\d.])${D}`, 'g');
/** 두 날짜를 잇는 물결 — 사이에 요일·시각만 있을 때 */
const RANGE_GAP = /^\s*일?\s*[.]?\s*(?:\([^)]{1,6}\))?\s*(?:(?:오전|오후|낮|정오)?\s*\d{1,2}(?::\d{2}(?::\d{2})?|시(?:\s*\d{1,2}분)?))?\s*(?:부터)?\s*[~∼〜～–—-]\s*(?:\([^)]{1,6}\))?\s*$/;
/** 마감을 말하는 줄 — 행사·전시·활동·발표 날짜와 가른다 */
const APPLY = /접수|모집\s*(?:기간|일정|마감)|신청|응모|제출|마감|공모\s*(?:기간|일정)|지원\s*(?:기간|마감)|등록\s*(?:기간|마감)|기한|deadline|apply|submission|registration/i;
const OTHER = /전시|행사|활동|교육|발표|시상|개최|운영|수상|지난|전년|공고일|기준|출생|계약|사업\s*기간|게시|등록일|작성일/;

export interface YearSlip { deadline: string; quote: string }
interface Hit { y: number | null; m: number; d: number; at: number; end: number; range: boolean }

function hits(text: string): Hit[] {
  const out: Hit[] = [];
  for (const x of text.matchAll(DATE)) {
    const yy = x[1]?.replace(/\D/g, '');
    const m = Number(x[2]), d = Number(x[3]);
    if (m < 1 || m > 12 || d < 1 || d > 31) continue;
    const at = x.index ?? 0, prev = out.at(-1);
    const range = !!prev && RANGE_GAP.test(text.slice(prev.end, at));
    let y: number | null = yy ? (yy.length === 4 ? Number(yy) : 2000 + Number(yy)) : null;
    if (y === null && range && prev!.y !== null) y = m < prev!.m ? prev!.y + 1 : prev!.y; // 「2026. 10. 21. ~ 11. 16.」 끝 날짜는 시작 연도를 잇는다
    out.push({ y, m, d, at, end: at + x[0].length, range });
  }
  return out;
}

const RECENT_DAYS = 90;
/** 글이 올라온 날(YYYY-MM-DD) — 구조화 데이터·상세 API·공모전 번호에서. 모르면 null */
export function postedDate(url: string, html: string): string | null {
  const no = url.match(/[?&]str_no=(20\d{2})(\d{2})(\d{2})/);
  if (no) return `${no[1]}-${no[2]}-${no[3]}`;
  return html.match(/\\?"(?:datePublished|created_at|regist_dt)\\?"\s*:\s*\\?"(20\d{2}-\d{2}-\d{2})/)?.[1] ?? null;
}

/**
 * 원문이 마감을 「같은 월·일, 한 해 앞」으로 말하면 그 날짜와 문장. 아니면 null.
 * 연도는 본문 쪽이 틀리기도 한다(12/22 전수: 「2026.12.14 ~ 2026.01.22」·12월에 올린 글의 「2026년 2월 15일까지」) —
 * 글이 올라온 날보다 앞선 마감, 올라온 날을 모르면 90일보다 전 마감으로는 고치지 않는다.
 */
export function yearSlip(deadline: string, text: string, ctx: { today: string; posted?: string | null }): YearSlip | null {
  const fixed = `${Number(deadline.slice(0, 4)) - 1}${deadline.slice(4)}`;
  const floor = ctx.posted ?? new Date(Date.parse(`${ctx.today}T00:00:00Z`) - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);
  if (fixed < floor) return null;
  const [y, m, d] = deadline.split('-').map(Number);
  const hs = hits(text);
  for (const [i, h] of hs.entries()) {
    if (h.y !== y - 1 || h.m !== m || h.d !== d) continue;
    const start = h.range ? hs[i - 1]!.at : h.at;
    const s0 = h.range ? hs[i - 1]! : null;
    if (s0?.y && (s0.y > h.y || (s0.y === h.y && (s0.m > h.m || (s0.m === h.m && s0.d > h.d))))) continue; // 시작이 끝보다 늦으면 본문 연도가 틀린 것
    const before = text.slice(Math.max(0, start - 30), start), after = text.slice(h.end, h.end + 30);
    // 가장 가까운 이름표가 무엇인지 본다 — 「전시기간 …」이 「접수 …」보다 뒤에 있으면 전시 날짜다
    const lastOf = (re: RegExp) => Math.max(-1, ...[...before.matchAll(new RegExp(re.source, 'gi'))].map((k) => k.index ?? -1));
    const apply = lastOf(APPLY), other = lastOf(OTHER);
    if (apply > other || (other < 0 && /^[^가-힣A-Za-z]{0,25}(?:\d{1,2}시\s*)?(?:까지|마감)/.test(after))) {
      return { deadline: fixed, quote: text.slice(Math.max(0, start - 20), h.end + 24).trim() };
    }
  }
  return null;
}

const NEAR_DAYS = 3;
/** 위비티 상세의 「접수기간 A ~ B」 — 목록 D-n으로 읽은 마감이 하루 이틀 어긋나면 B로(12/22 전수: 158건 중 51건이 하루 늦음). 크게 다르면 건드리지 않는다 */
export function wevityTerm(url: string, deadline: string, text: string): YearSlip | null {
  if (!/^https?:\/\/(?:www\.)?wevity\.com\//.test(url)) return null;
  const m = text.match(/접수\s*기간\s*(?:\d{4}-\d{2}-\d{2})?\s*~\s*(\d{4}-\d{2}-\d{2})/);
  if (!m || m[1] === deadline) return null;
  return Math.abs(Date.parse(m[1]!) - Date.parse(deadline)) <= NEAR_DAYS * 86_400_000 ? { deadline: m[1]!, quote: m[0] } : null;
}

/** unstop — 싣던 값은 대회 끝나는 날(end_date)이라 참가 신청이 끝난 대회도 열려 보였다(12/22). 상세 API의 신청 마감이 더 이르면 그날로.
 *  인도 시각 새벽(0~7시)에 닫히면 마지막 날은 하루 앞이다(12/23: 0시로 닫히는 256쪽이 그날 하루 종일 되는 것처럼 보임). 낮에 닫히면 한국 시각(+3:30)을 함께 준다 */
export function unstopRegnEnd(url: string, deadline: string, json: string): (YearSlip & { time?: string }) | null {
  if (!/^https?:\/\/(?:www\.)?unstop\.com\//.test(url)) return null;
  let end: unknown;
  try { end = (JSON.parse(json) as { data?: { competition?: { regnRequirements?: { end_regn_dt?: unknown } } } })?.data?.competition?.regnRequirements?.end_regn_dt; } catch { return null; }
  const m = typeof end === 'string' ? end.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/) : null;
  if (!m) return null;
  const min = Number(m[2]) * 60 + Number(m[3]), kst = min + 210;
  const day = min < 420 ? new Date(Date.parse(`${m[1]}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10) : m[1]!;
  if (day >= deadline) return null;
  const time = min >= 420 && kst < 1440 ? { time: `${String(Math.floor(kst / 60)).padStart(2, '0')}:${String(kst % 60).padStart(2, '0')}` } : {};
  return { deadline: day, quote: `registration ends ${m[1]}T${m[2]}:${m[3]} IST`, ...time };
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** devpost — 공개 목록의 제출 기간(「Jan 23 - 24, 2027」) 끝 날로. 대회가 날짜를 옮기거나 첫날로 실린 것(12/22: 47건 중 10건). 한국 시각으로 하루 넘어간 마감은 맞는 값이라 둔다 */
export function devpostEnd(url: string, deadline: string, period: string): YearSlip | null {
  if (!/^https?:\/\/[^/]+\.devpost\.com\//.test(url)) return null;
  const m = period.trim().match(/^(?:([A-Z][a-z]{2}) \d{1,2}(?:, \d{4})? - )?(?:([A-Z][a-z]{2}) )?(\d{1,2}), (\d{4})$/);
  const mon = MON.indexOf(m?.[2] ?? m?.[1] ?? '');
  if (!m || mon < 0) return null;
  const end = `${m[4]}-${String(mon + 1).padStart(2, '0')}-${m[3]!.padStart(2, '0')}`;
  const over = (Date.parse(deadline) - Date.parse(end)) / 86_400_000;
  return over === 0 || over === 1 ? null : { deadline: end, quote: `submission period ${period.trim()}` };
}

/** 「접수기간 … ~ 2026년 12월 23일 (수) 13:00」의 시각 — 접수를 말하는 줄에서 마감일 바로 뒤에 적힌 것만, 서로 다르면 모른다(12/22 검수: 1919 오디션이 시각 없이 보임) */
export function termTime(deadline: string, text: string): { time: string; quote: string } | null {
  const [y, m, d] = deadline.split('-').map(Number);
  const hs = hits(text), found = new Map<string, string>();
  for (const [i, h] of hs.entries()) {
    if (h.m !== m || h.d !== d || (h.y !== null && h.y !== y)) continue;
    const start = h.range ? hs[i - 1]!.at : h.at;
    const before = text.slice(Math.max(0, start - 30), start);
    const lastOf = (re: RegExp) => Math.max(-1, ...[...before.matchAll(new RegExp(re.source, 'gi'))].map((k) => k.index ?? -1));
    if (/"\s*:\s*"/.test(before)) continue; // JSON 칸의 시각은 접수 마감이 아닐 수 있다
    const after = text.slice(h.end, h.end + 80);
    const apply = lastOf(APPLY), other = lastOf(OTHER);
    // 이름표가 앞에 없으면 「모집공고 : A ~ B」이거나, 날짜 뒤에 「…: 완성본 제출 마감」이라 적은 것만
    const behind = other < 0 && apply < 0 && (h.range ? /모집/.test(before) : /^[^:：\n]{0,30}[:：]\s*[^:：\n]{0,34}(?:제출|접수|응모|신청)\s*마감/.test(after) && !OTHER.test(after.slice(0, 50)));
    if (apply <= other && !behind) continue;
    const apart = /^\s*일?\s*(?:\([^)]{1,6}\))?[^:：\d]{0,8}접수\s*시작\s*\d{1,2}:\d{2}[^\d]{0,8}접수\s*마감\s*(\d{1,2}):(\d{2})/.exec(after); // 「~2월 3일 - 접수 시작 00:00 - 접수 마감 18:00」
    if (apart) { found.set(`${apart[1].padStart(2, '0')}:${apart[2]}`, text.slice(Math.max(0, start - 20), h.end + apart[0].length).trim()); continue; }
    const t = /^\s*일?\s*[.,]?\s*(?:[([]\s*[월화수목금토일](?:요일)?\s*[)\]])?\s*[,.]?\s*[([]?\s*(오전|오후|낮|밤|자정|정오)?\s*(?:(\d{1,2})\s*(?::\s*(\d{2})|시(?:\s*(\d{1,2})\s*분)?))?/.exec(text.slice(h.end, h.end + 30));
    if (!t || (!t[2] && t[1] !== '자정' && t[1] !== '정오') || /^\s*(?::\d{2})?\s*[~∼–-]\s*(?:오전|오후)?\s*\d{1,2}\s*(?::\d|시)/.test(text.slice(h.end + t[0].length, h.end + t[0].length + 14))) continue;
    let hh = t[2] ? Number(t[2]) : t[1] === '정오' ? 12 : 24;
    const mm = Number(t[3] ?? t[4] ?? 0);
    const half = /^\s*(?::\d{2})?\s*([ap])\.?m\b/i.exec(text.slice(h.end + t[0].length, h.end + t[0].length + 8))?.[1]?.toLowerCase(); // 「11:59:59pm」
    if ((/오후|밤/.test(t[1] ?? '') || half === 'p') && hh < 12) hh += 12;
    if (hh > 24 || mm > 59 || (hh === 0 && mm === 0)) continue; // 00:00은 날짜만 적은 칸이다
    found.set(hh === 24 ? '23:59' : `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, text.slice(Math.max(0, start - 20), h.end + t[0].length).trim());
  }
  if (found.size > 1) found.delete('23:59'); // 모음 사이트가 시각을 모를 때 적는 값 — 본문에 다른 시각이 있으면 그것
  const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
  if (found.size === 2) { const [a, b] = [...found.keys()].sort(); if (min(b!) - min(a!) === 1) found.delete(b!); } // 「17:59:59 까지」와 「18:00」은 같은 마감
  if (found.size !== 1) return null;
  const [[time, quote]] = [...found];
  return { time, quote };
}
