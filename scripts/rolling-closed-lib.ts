// SPEC §85 — 기업마당 밖 상시 공고의 원문 상태 읽기. 화면이 안 쓰는 파일이라 화면 잠금에 안 걸리게 scripts에 둔다. 순수.
import type { DeadlineFix } from '../src/application/deadlineFix.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import { isOpen } from '../src/domain/freshness.ts';

/** 온통청년 정책 번호(주소 끝) */
export const youthId = (url: string): string | null => /^https?:\/\/www\.youthcenter\.go\.kr\/.*\/ythPlcyDetail\/(\d+)/.exec(url)?.[1] ?? null;

/** 온통청년 찾기(pubot/search/portalPolicySearch) 답 → 정책 번호 → 신청 상태(상시·진행중·마감). 망가졌거나 비었으면 null */
export function youthStates(payload: string): Map<string, string> | null {
  try {
    const rows = (JSON.parse(payload) as { searchResult?: { youthpolicy?: { DOCID?: string; APLY_PRD_SE_CD?: string }[] } }).searchResult?.youthpolicy;
    if (!rows?.length) return null;
    return new Map(rows.filter((r) => r.DOCID && r.APLY_PRD_SE_CD).map((r) => [r.DOCID!, r.APLY_PRD_SE_CD!]));
  } catch { return null; }
}
/** 원문이 마감일 때만 근거 문장. 목록에 없다는 것만으로는 닫지 않는다 */
export const youthClosedQuote = (state: string | undefined): string | null => (state === '마감' ? '온통청년 신청기간: 마감' : null);

/** §105 — 상시로 적혀 있어도 온통청년이 적은 사업 기간이 지났으면 끝난 것이다(칸이 비었거나 0이면 모른다) */
export const youthTermPast = (row: { APLY_PRD_SE_CD?: string; BIZ_PRD_BGNG_YMD?: string; BIZ_PRD_END_YMD?: string } | undefined, today: string): string | null =>
  row?.APLY_PRD_SE_CD === '상시' && /^\d{8}$/.test(row.BIZ_PRD_END_YMD ?? '') && row.BIZ_PRD_END_YMD! < today.replaceAll('-', '') ? `온통청년 사업기간: ${row.BIZ_PRD_BGNG_YMD ?? ''}~${row.BIZ_PRD_END_YMD}` : null;

/** 슈퍼팀 지원금 이름(주소 끝) */
export const superteamSlug = (url: string): string | null => /^https?:\/\/earn\.superteam\.fun\/grants\/([^/?#]+)/.exec(url)?.[1] ?? null;
export const PAUSED_QUOTE = 'Applications Paused (슈퍼팀 지원 멈춤)';
export const REOPEN_QUOTE = 'Apply Now (슈퍼팀 지원 다시 받음)';
/** 쪽에 실린 그 지원금 자기 칸(slug부터 다음 slug 전까지)의 isPaused. 칸이 없으면 null */
export function superteamPaused(html: string, slug: string): boolean | null {
  const t = html.replace(/\\"/g, '"'), key = `"slug":"${slug}"`;
  for (let i = t.indexOf(key); i >= 0; i = t.indexOf(key, i + key.length)) {
    const end = t.indexOf('"slug":"', i + key.length), own = t.slice(i + key.length, end < 0 ? undefined : end);
    const m = /"isPaused":(true|false)/.exec(own);
    if (m) return m[1] === 'true';
  }
  return null;
}

/** 요즘것들은 지운 글을 404 쪽으로 보낸다. 잠깐 막힌 것과 가르려고 쪽 제목까지 본다 */
export const allforyoungGone = (status: number, html: string): string | null =>
  status === 404 && /<title>\s*404 - 요즘것들/.test(html) ? '요즘것들 원문 글이 지워짐(404)' : null;

/** 쪽 글만(스크립트·주석·표시 걷고 한 줄로) */
export const pageText = (html: string): string => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const DAY = String.raw`(?:(\d{4}|\d{2})\s*[.\-/년]\s*)?(\d{1,2})\s*[.\-/월]\s*(\d{1,2})(?!\d)\s*일?`;
const iso = (y: string | number, m: string | number, d: string | number) => `${String(y).length === 2 ? `20${y}` : y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/** 「시작 ~ 끝」의 끝날. 끝에 해가 없으면 시작의 해, 시작보다 이르면 다음 해 */
const endOf = (s: RegExpExecArray, e: RegExpExecArray | null): string | null => {
  if (!e || !s[1]) return e?.[1] ? iso(e[1], e[2]!, e[3]!) : null;
  if (e[1]) return iso(e[1], e[2]!, e[3]!);
  const start = iso(s[1], s[2]!, s[3]!), end = iso(s[1], e[2]!, e[3]!);
  return end < start ? iso(Number(start.slice(0, 4)) + 1, e[2]!, e[3]!) : end;
};
/** 표시(label) 뒤마다 끝날을 읽는다. 하나라도 끝날이 없거나 안 지났으면 null, 모두 지났으면 첫 문장 */
function allPast(text: string, label: RegExp, today: string, single: boolean): string | null {
  let quote: string | null = null;
  for (const m of text.matchAll(label)) {
    const rest = text.slice(m.index + m[0].length, m.index + m[0].length + 80);
    const s = new RegExp(`^\\s*[:：]?\\s*${DAY}`).exec(rest);
    if (!s) { if (/^\s*[:：]?\s*(?:연중|상시|수시|\d)/.test(rest)) return null; continue; }
    const after = rest.slice(s[0].length), tilde = /^[^~∼～가-힣]{0,14}(?:\([가-힣]\))?[^~∼～가-힣]{0,14}[~∼～]/.exec(after);
    let end: string | null;
    if (tilde) {
      const tail = after.slice(tilde[0].length), e = new RegExp(`^\\s*${DAY}`).exec(tail);
      end = e ? endOf(s, e) : single && /^\s*\d{1,2}:\d{2}/.test(tail) && s[1] ? iso(s[1], s[2]!, s[3]!) : null; // 「10. 02. 13:00 ~ 17:00」은 그날
    } else end = single && s[1] ? iso(s[1], s[2]!, s[3]!) : null;
    if (!end || end >= today) return null;
    quote ??= text.slice(m.index, m.index + m[0].length + 60).trim();
  }
  return quote;
}
/** 접수·신청·모집 기간의 끝날이 모두 지났으면 근거 문장 */
export const windowPast = (text: string, today: string): string | null => {
  const last = /접수\s?마감일\s*[:：]?\s*((?:\d{4}|\d{2})[.\-/]\d{1,2}[.\-/]\d{1,2})/.exec(text);
  const q = allPast(text, /(?:접수|신청|모집)\s?기간/g, today, false);
  if (q || !last) return q;
  if (/(?:접수|신청|모집)\s?기간/.test(text)) return null;
  const [y, m, d] = last[1]!.split(/[.\-/]/) as [string, string, string];
  return iso(y, m, d) < today ? last[0] : null;
};
/** 온통청년 글에 「일시 : 날짜」로 적힌 행사 날이 모두 지났으면 근거 문장 */
export const eventPast = (text: string, today: string): string | null => allPast(text.replace(/\s+/g, ' '), /일\s*시(?=\s*[:：])/g, today, true);

/** 충북 청년포털 쪽의 「신청시기 및 방법 시기 …」. 달까지만 적힌 것도 그 달 끝날로 읽는다 */
export function chungbukPast(text: string, today: string): string | null {
  const m = /신청시기 및 방법 시기\s*[:：]?\s*(.{2,90}?)\s*(?:※|방법|$)/.exec(text);
  if (!m) return null;
  const when = /모집[^(]{0,8}\(([^)]*)\)/.exec(m[1]!)?.[1] ?? m[1]!;
  if (/연중|상시|수시|소진|추후/.test(when)) return null;
  const r = /^(?:(\d{4})\s*[.년]\s*)?(\d{1,2})\s*[.월]?\s*(?:(\d{1,2})\s*[.일]?)?\s*[~∼～]\s*(?:(\d{4})\s*[.년]\s*)?(\d{1,2})\s*[.월]\s*(?:(\d{1,2})\s*[.일])?/.exec(when);
  if (!r) return null;
  const y = r[4] ?? r[1] ?? today.slice(0, 4), end = iso(y, r[5]!, r[6] ?? 31);
  return end < today && Number(r[5]) >= Number(r[2]) ? `신청시기 ${m[1]!.trim()}` : null;
}

type YouthRow = { DOCID?: string; APLY_PRD_SE_CD?: string; BIZ_PRD_BGNG_YMD?: string; BIZ_PRD_END_YMD?: string; PLCY_EXPLN_CN?: string; APLY_URL_ADDR?: string; REF_URL_ADDR1?: string; REF_URL_ADDR2?: string };
/** 온통청년 찾기 답 → 정책 번호 → 한 줄(글과 주관 기관 주소) */
export function youthRows(payload: string): Map<string, YouthRow> {
  try { return new Map(((JSON.parse(payload) as { searchResult?: { youthpolicy?: YouthRow[] } }).searchResult?.youthpolicy ?? []).filter((r) => r.DOCID).map((r) => [r.DOCID!, r])); } catch { return new Map(); }
}
/** 주관 기관 쪽 주소. 첫 화면에는 다른 사업의 기간이 섞여 있어 뺀다 */
export const youthPages = (r: YouthRow): string[] => [...new Set([r.APLY_URL_ADDR, r.REF_URL_ADDR1, r.REF_URL_ADDR2].filter((u): u is string => !!u?.trim())
  .map((u) => (/^https?:/.test(u.trim()) ? u.trim() : `https://${u.trim()}`)))].filter((u) => { try { const p = new URL(u); return p.search.length > 1 || !/^\/?$|(?:main|index)(?:\.\w+)?\/?$/.test(p.pathname); } catch { return false; } });

/** 접수 칸을 글로 싣는 모음 사이트 */
export const isBoard = (u: string): boolean => /^https?:\/\/(?:www\.)?(?:linkareer\.com|wevity\.com|all-con\.co\.kr|allforyoung\.com|thinkcontest\.com|contestkorea\.com)\//.test(u);
/** 글에 걸린 구글 신청 폼(링커리어 자기 폼은 뺀 뒤 넘긴다) */
export const formLinks = (html: string): string[] => [...new Set(html.match(/https?:\/\/(?:forms\.gle\/[\w-]+|docs\.google\.com\/forms\/d\/e\/[\w-]+)/g) ?? [])].map((u) => (u.includes('docs.') ? `${u}/viewform` : u));
export const formOpen = (url: string, html: string): boolean => !/closedform/.test(url) && !/<title>\s*(?:\[링커리어\]|링커리어)/.test(html) && !/더 이상 응답을 받지 않|no longer accepting responses/.test(html);

const READABLE = (u: string) => !!youthId(u) || !!superteamSlug(u) || isBoard(u);
/** 다시 볼 공고: 열린 상시 공고 가운데 원문 상태를 기계로 읽을 수 있는 곳 */
export const rollingTargets = (listings: PublicListing[], today: string): PublicListing[] =>
  listings.filter((l) => l.rolling && isOpen(l, today) && READABLE(l.url));
/** 지원 멈춤으로 닫은 슈퍼팀 공고 — 다시 받으면 연다 */
export const reopenTargets = (listings: PublicListing[], fixes: ReadonlyMap<string, DeadlineFix>): PublicListing[] =>
  listings.filter((l) => !l.rolling && l.deadline === null && fixes.get(l.url)?.closed && fixes.get(l.url)!.quote === PAUSED_QUOTE);
