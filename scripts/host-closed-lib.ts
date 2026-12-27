// SPEC §98 — 기업마당 상시 공고의 주최 쪽 상태 읽기. 화면이 안 쓰는 파일이라 화면 잠금에 안 걸리게 scripts에 둔다. 순수.
import type { PublicListing } from '../src/domain/listing.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { pageText, windowPast } from './rolling-closed-lib.ts';

export const noticeId = (url: string): string | null => /^https?:\/\/www\.bizinfo\.go\.kr\/.*[?&]pblancId=(PBLN_\d+)/.exec(url)?.[1] ?? null;
/** 기업마당 상세의 「출처 바로가기」 주소 */
export function hostUrl(html: string): string | null {
  const u = /<a href="([^"]*)"[^>]*id="barogagi"/.exec(html)?.[1]?.replace(/&amp;/g, '&').trim();
  return u && /^https?:\/\//.test(u) ? u : null;
}
/** 강원경제진흥원은 12월에 누리집을 새로 열며 옛 글을 old로 옮겼다(옛 주소는 404) */
export const liveUrl = (u: string): string => u.replace(/^https?:\/\/(?:www\.)?gwep\.or\.kr\/bbs\//, 'https://old.gwep.or.kr/bbs/');
/** 옛 관공서 쪽은 euc-kr이 섞여 있다. 쪽에 적힌 이름은 끼운 스크립트 것일 때가 있어 글자로 가린다 */
export function decodePage(b: Uint8Array): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { /* 아래 */ }
  const utf = new TextDecoder().decode(b), kr = new TextDecoder('euc-kr').decode(b), bad = (s: string) => s.split('\ufffd').length;
  return bad(kr) < bad(utf) ? kr : utf;
}
/** 다시 볼 공고: 열린 기업마당 상시 공고 */
export const hostTargets = (listings: PublicListing[], today: string): PublicListing[] => listings.filter((l) => l.rolling && isOpen(l, today) && noticeId(l.url));

const SHUT = '(?:접수|모집|신청|공고|사업)?(?:마감|종료|완료)';
const squeeze = (s: string) => s.replace(/\s+/g, '');
/** 이름에서 앞 [지역]과 해, 끝의 공고를 뗀 알맹이. 짧으면 다른 글과 섞이므로 null */
export function nameCore(name: string): string | null {
  const s = squeeze(name.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/20\d{2}년도?/g, ' ')).replace(/\(.*?\)/g, '').replace(/(?:참여|참가|수혜)?(?:기업|업체|자)?(?:추가|연장)?(?:모집|지원|시행|수정|변경|계획|통합|재)*공고$/, '');
  return s.length >= 8 ? s.slice(0, 12) : null; // 뒤쪽 말(신청기업 모집, 참여자 모집)은 주최마다 다르게 적는다
}
/** 글 제목 바로 앞이나 바로 뒤에 붙은 끝남 표시. 마감일·마감 시까지·마감임박·조기마감은 표시가 아니다 */
export function titleShut(html: string, name: string): string | null {
  const own = [...html.matchAll(/<title[^>]*>([^<]{4,300})<\/title>|property="og:title"\s+content="([^"]{4,300})"/gi)].map((m) => pageText(m[1] ?? m[2]!));
  const tagged = own.find((s) => new RegExp(`[\\[(<【（]\\s*(?:예산\\s?소진(?:으로|에 따른|에 따라)?\\s?)?${SHUT.replace(')?(', ')?\\s?(')}\\s*[\\])>】）]`).test(s));
  if (tagged) return `글 제목: ${tagged.slice(0, 120)}`;
  const core = nameCore(name);
  if (!core) return null;
  const t = squeeze(pageText(html));
  for (let i = t.indexOf(core); i >= 0; i = t.indexOf(core, i + core.length)) {
    const before = t.slice(Math.max(0, i - 40), i), after = t.slice(i + core.length, i + core.length + 60);
    const m = new RegExp(`(?:^|[^가-힣])([\\[(<【（]?${SHUT}[\\])>】）]?)[^가-힣A-Za-z]{0,3}(?:\\[[^\\]]{1,8}\\])?(?:20\\d{2}(?:년도?)?)?[가-힣]{0,8}(?:20\\d{2}(?:년도?)?)?$`).exec(before)
      ?? new RegExp(`^[^\\[(<【（]{0,25}([\\[(<【（](?:예산소진(?:으로|에따른|에따라)?|선착순)?${SHUT}[\\])>】）])`).exec(after);
    if (m && !/이전글|다음글|이전|다음/.test(before) && !/이전글|다음글|목록/.test(after.slice(0, after.indexOf(m[1]!) + 1))) return `글 제목 표시: ${m[1]} ${name}`;
  }
  return null;
}
/** 주최가 제목을 조금 다르게 적었을 때. 끝남 표시 바로 옆 글이 우리 이름과 두 글자씩 7할 넘게 겹치고 차수·반기가 같아야 한다(같은 사업의 1차 글이 옆 줄에 있는 쪽이 많다) */
export function nearShut(html: string, name: string): string | null {
  const plain = (s: string) => s.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/20\d{2}(?:년도?)?|참여|참가|수혜|기업|업체|모집|공고|지원|사업|신청|추가|변경|수정/g, '').replace(/[^가-힣A-Za-z0-9]/g, '');
  const pairs = (s: string) => new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)));
  const round = (s: string) => [...new Set(s.match(/\d+\s?차|[상하]반기|추경/g) ?? [])].sort().join();
  const mine = pairs(plain(name)), t = pageText(html), w = name.length + 12;
  if (mine.size < 6) return null;
  for (const m of t.matchAll(/[[(<【（]\s*(?:예산\s?소진\s?)?(?:접수|모집|신청|공고|사업)?\s?(?:마감|종료|완료)\s*[\])>】）]/g)) {
    const end = m.index + m[0].length, before = t.slice(Math.max(0, m.index - w), m.index), after = t.slice(end, end + w);
    for (const [seg, edge] of [[after, before.slice(-14)], [before, t.slice(Math.max(0, m.index - w - 10), m.index)]] as const) {
      if (/이전\s?글|다음\s?글|목록/.test(edge) || round(seg) !== round(name)) continue;
      const theirs = pairs(plain(seg));
      if ([...mine].filter((x) => theirs.has(x)).length / mine.size >= 0.7) return `글 제목 표시: ${(seg === after ? m[0] + seg : seg + m[0]).trim().slice(0, 110)}`;
    }
  }
  return null;
}
/** 접수가 끝났다고 알린 문장. 조건을 말하는 문장(될 수 있음, 시 마감)은 아니다 */
export function shutSentence(html: string): string | null {
  const t = pageText(html);
  const m = /(?:예산|자금|사업비|지원금)[^.。※]{0,14}소진[^.。※]{0,20}(?:접수|신청|모집|사업|지원)[^.。※]{0,12}(?:마감|종료)(?:되었|됐|하였|했|합니다|됨을|되었음)[^.。※]{0,12}|(?:예산|사업비|자금)[이가은는]?\s?(?:모두|전액|전부)\s?소진(?:되었습니다|되었음|됐습니다)|예산\s?소진으로\s?(?:조기\s?)?마감되었|(?:접수|신청|모집)\s?마감\s?완료|일\s?기준(?:으로)?\s?마감되었습니다|소진으로\s?인한\s?조기\s?(?:모집|접수|신청)\s?(?:마감|종료)(?!\s?(?:될|가능))|(?:접수|신청|모집|사업)[이가은는을를]?\s?(?:조기\s?)?(?:마감|종료)(?:되었습니다|되었음|됐습니다|하였습니다|했습니다)/.exec(t);
  return m && !/경우|수 있/.test(t.slice(m.index - 20 < 0 ? 0 : m.index - 20, m.index + m[0].length + 12)) ? m[0].trim() : null;
}
/** 사업 관리 누리집이 스스로 내는 상태 칸 */
const BADGE: [RegExp, RegExp][] = [
  [/^https?:\/\/tradesupport\.gwd\.go\.kr\//, /접수마감(?=\s+20\d{2})/],
  [/^https?:\/\/(?:www\.)?cwip\.or\.kr\//, /종료(?= 신청기간)/],
  [/^https?:\/\/pms\.gwep\.or\.kr\//, /사업공고 > 사업공고 마감/],
  [/^https?:\/\/[^/]*gntp\.or\.kr\//, /이미 공고 일자가 만료된 게시글/],
  [/^https?:\/\/(?:www\.)?gepa\.kr\//, /종료(?= 담당자 )/],
  [/^https?:\/\/(?:www\.)?ggeea\.or\.kr\//, /상태 마감/],
  [/^https?:\/\/pms\.ripc\.org\//, /접수\s?기간 [\d.~: ]+공고상태 공고종료/],
  [/^https?:\/\/trade\.bepa\.kr\//, /목록으로 마감/],
  [/^https?:\/\/(?:www\.)?bepa\.kr\//, /종료(?= .{4,80}신청기간 20\d{2})/],
  [/^https?:\/\/(?:www\.)?gdtp\.or\.kr\//, /공고상태 (?:마감|종료|완료)/],
  [/^https?:\/\/(?:www\.)?cnsp\.or\.kr\//, /모집종료(?= .{4,80}사업기간)/],
];
export const badgeShut = (url: string, html: string): string | null => {
  const t = `${pageText(html)} ${[...html.matchAll(/alert\('([^']{4,80})'\)/g)].map((a) => a[1]).join(' ')}`, r = BADGE.find(([u]) => u.test(url))?.[1], m = r && r.exec(t);
  return m ? `주최 상태 칸: ${m[0].trim()}` : null;
};
/** 글 하나를 여는 주소인가. 첫 화면이나 목록에는 다른 사업과 다른 지역의 말이 섞여 있다(지식재산센터 첫 화면은 센터마다 마감이 다름) */
export const isDetail = (u: string): boolean => { try { const p = new URL(u); return p.search.length > 1 || /\d{2,}/.test(p.pathname) || /view|detail/i.test(p.pathname); } catch { return false; } };
/** 접수일정이라고 적는 곳(전북경제통상진흥원)까지 접수 기간으로 읽는다 */
const cellPast = (html: string, name: string, today: string): string | null => {
  if (/상시/.test(name)) return null; // 상시 공고는 칸에 어림한 날을 넣어 두는 곳이 있다(대구 청년 Tech-Up: 칸 ~11.7, 공고문 ~모집완료시)
  if (/(?:접수|신청|모집)\s?기간\s*[:：]?\s*(?:매월|월별|분기별|매\s?분기)/.test(pageText(html))) return null; // 달마다 새로 받는 사업의 지난달 글
  if (/[은는]\s?(?:연중\s?)?(?:상시|수시)\s?(?:모집|접수|신청)|[~∼～]\s?(?:상시|수시|(?:예산|자금|사업비|모집)\s?(?:소진|완료|마감))/.test(pageText(html))) return null; // 여러 공고를 묶은 글: 칸은 한 공고 것이고 나머지는 상시(중기부 외국인력 추천)
  const q = windowPast(pageText(html).replace(/접수\s?일정(?=\s*20\d{2})/g, '접수기간').replace(/접수기간(?:\/상태|\s필수)/g, '접수기간').replace(/\(\s*\)/g, ' ').replace(/(접수|신청|모집)\s(기간)/g, '$1$2'), today);
  return q && `주최 ${q}`;
};
/** 주최 쪽이 끝났으면 근거 문장, 아니면 null */
export const hostClosed = (url: string, name: string, html: string, today: string): string | null =>
  !isDetail(url) ? null : badgeShut(url, html) ?? cellPast(html, name, today) ?? titleShut(html, name) ?? nearShut(html, name) ?? shutSentence(html);
