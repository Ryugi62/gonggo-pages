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
const plain = (s: string) => s.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/20\d{2}(?:년도?)?|참여|참가|수혜|기업|업체|모집|공고|지원|사업|신청|추가|변경|수정/g, '').replace(/[^가-힣A-Za-z0-9]/g, '');
const pairs = (s: string) => new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)));
const round = (s: string) => [...new Set((s.match(/\d+\s?차|\d\s?분기|[상하]반기|추경/g) ?? []).map(squeeze))].sort().join();
/** 해 다음에 나오는 고장 이름(2026년 울산자유무역지역, 2026년 김천시 중소기업). 같은 사업을 고장마다 따로 여는 곳이 많다 */
const places = (s: string) => (/20\d{2}\s?년도?(.*)/.exec(s)?.[1] ?? '').match(/서울|부산|대구|인천|광주|대전|울산|세종|강원|경기|충북|충남|전북|전남|경북|경남|제주|마산|군산|(?<![가-힣])[가-힣]{2}(?=[시군](?![가-힣]))/g) ?? [];
/** 목록 한 줄이 우리 공고인가: 두 글자씩 7할 넘게 겹치고 차수·반기·분기가 같다. 선정 결과와 지난해 글은 아니다 */
export const sameRow = (row: string, name: string): boolean => {
  const mine = pairs(plain(name)), theirs = pairs(plain(row));
  const years: string[] = row.replace(/20\d{2}\s*[-./]\s*\d{1,2}/g, '').match(/20\d{2}(?=\s?년)/g) ?? [], own: string[] = name.match(/20\d{2}(?=\s?년)/g) ?? [];
  const near = mine.size >= 6 ? [...mine].filter((x) => theirs.has(x)).length / mine.size >= 0.7 : mine.size >= 3 && plain(row).includes(plain(name)); // 짧은 이름은 통째로 들어 있어야
  return near && round(row) === round(name)
    && places(row).every((p) => name.includes(p)) && places(name).every((p) => row.includes(p)) && !/결과|선정자|교육생/.test(row) && (!years.length || !own.length || years.some((y) => own.includes(y)));
};
/** 목록에서 우리 글 줄 하나(같은 이름이 여럿이면 우리 글 번호를 가려야 하므로 상태가 갈리면 null)에 적힌 끝남 표시 */
export function rowShut(rows: string[], name: string): string | null {
  const shut = (r: string) => /마감\s?(?:되었습니다|되었음|됐습니다)|(?:접수|모집|신청|공고)\s?(?:마감|완료|종료)(?!\s?(?:시|일))|(?:^|[\s[(<【])(?:마감|완료|종료)(?=$|[\s\])>】])(?!\s?임박)/.test(r);
  const own = rows.map((r) => r.replace(/\s+/g, ' ').trim()).filter((r) => sameRow(r, name));
  const notice = own.find((r) => /(?:종료|마감)\s?공고/.test(r)); // 원래 글은 두고 종료 공고를 따로 올리는 시군(속초, 공주, 산청, 세종)
  return notice ? `주최 종료 공고: ${notice.slice(0, 150)}` : own.length && own.every(shut) ? `주최 목록: ${own[0]!.slice(0, 150)}` : null;
}
/** 주최가 제목을 조금 다르게 적었을 때. 끝남 표시 바로 옆 글이 우리 이름과 두 글자씩 7할 넘게 겹치고 차수·반기가 같아야 한다(같은 사업의 1차 글이 옆 줄에 있는 쪽이 많다) */
export function nearShut(html: string, name: string): string | null {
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
  [/^https?:\/\/(?:www\.)?jbtp\.or\.kr\//, /상태 ?: ?마감 마감일 ?: ?[\d-]+/],
  [/^https?:\/\/(?:www\.)?itp\.or\.kr\//, /진행상태 마감 마감일 [\d-]+/], // 상태가 그림이라 그림 설명으로 읽는다
  [/^https?:\/\/(?:www\.)?sbiz24\.kr\//, /접수 기간이 마감 ?되었습니다/],
  [/^https?:\/\/(?:www\.)?ggbaro\.kr\//, /접수마감(?= 공고안내)/],
  [/^https?:\/\/(?:www\.)?kotra\.or\.kr\//, /신청마감(?= 목록보기)/],
  [/^https?:\/\/(?:www\.)?fanfandaero\.kr\//, /신청마감(?= 목록 사업기간)/],
];
/** 작은 상태 그림(마감·진행중)은 그림 설명을 글로 바꿔 읽는다 */
const withAlt = (html: string) => html.replace(/<img\b[^>]*\balt="([^"<>]{1,12})"[^>]*>/gi, ' $1 ');
export const badgeShut = (url: string, html: string): string | null => {
  const t = `${pageText(withAlt(html))} ${[...html.matchAll(/alert\('([^']{4,80})'\)/g)].map((a) => a[1]).join(' ')}`, r = BADGE.find(([u]) => u.test(url))?.[1], m = r && r.exec(t);
  return m ? `주최 상태 칸: ${m[0].trim()}` : null;
};
/** 글 하나를 여는 주소인가. 첫 화면이나 목록에는 다른 사업과 다른 지역의 말이 섞여 있다(지식재산센터 첫 화면은 센터마다 마감이 다름) */
export const isDetail = (u: string): boolean => { try { const p = new URL(u); return p.search.length > 1 || /\d{2,}/.test(p.pathname + p.hash) || /view|detail/i.test(p.pathname); } catch { return false; } };
/** 접수일정이라고 적는 곳(전북경제통상진흥원)까지 접수 기간으로 읽는다 */
const cellPast = (html: string, name: string, today: string): string | null => {
  if (/상시/.test(name)) return null; // 상시 공고는 칸에 어림한 날을 넣어 두는 곳이 있다(대구 청년 Tech-Up: 칸 ~11.7, 공고문 ~모집완료시)
  if (/(?:접수|신청|모집)\s?기간\s*[:：]?\s*(?:매월|월별|분기별|매\s?분기)/.test(pageText(html))) return null; // 달마다 새로 받는 사업의 지난달 글
  if (/[은는]\s?(?:연중\s?)?(?:상시|수시)\s?(?:모집|접수|신청)|[~∼～]\s?(?:상시|수시|(?:예산|자금|사업비|모집)\s?(?:소진|완료|마감))/.test(pageText(html))) return null; // 여러 공고를 묶은 글: 칸은 한 공고 것이고 나머지는 상시(중기부 외국인력 추천)
  const q = windowPast(pageText(html).replace(/접수\s?일정(?=\s*20\d{2})/g, '접수기간').replace(/접수기간(?:\/상태|\s필수)/g, '접수기간').replace(/\(\s*\)/g, ' ').replace(/(접수|신청|모집)\s(기간)/g, '$1$2'), today);
  return q && `주최 ${q}`;
};
const YMD = String.raw`(?:[‘’'\x60]?(\d{4}|\d{2})\s*[.년]\s*)?(\d{1,2})\s*(?:월\s*말|[.월])\s*(?:(\d{1,2})(?![\d차월])\s*[.일]?)?`;
/** 달까지만 적은 끝날(2026. 1월 ~ 9월, 3.~11.)과 「~ 26.11.15 : 수시모집」. 끝날 뒤에 소진 시까지가 붙어도 그 날이 지나면 끝이다(12/27 검수에서 넷 놓침).
 * 신청·접수·모집·지원 기간의 끝날이 하나라도 안 지났거나, 끝날 없이 소진시까지·상시라고 적힌 칸이 있으면 null */
export function softEnd(html: string, today: string): { end: string; quote: string } | null {
  const t = pageText(html).split(/이전\s?글|다음\s?글/)[0]!, full = (y: string | undefined) => (y ? (y.length === 2 ? `20${y}` : y) : undefined);
  let last: { end: string; quote: string } | null = null;
  const add = (y: string | undefined, m: string, d: string | undefined, start: string | undefined, q: string) => {
    const year = full(y) ?? start ?? today.slice(0, 4), n = Number(m);
    if (n < 1 || n > 12 || Number(d ?? 1) > 31 || (start && start !== year)) return false; // 지난해부터 이어지는 사업은 사람이 본다
    const end = `${year}-${m.padStart(2, '0')}-${(d ?? '31').padStart(2, '0')}`;
    if (!last || end > last.end) last = { end, quote: q.replace(/\s+/g, ' ').trim() };
    return true;
  };
  for (const m of t.matchAll(/(?:신청|접수|모집|지원)\s?(?:\(?\s?(?:접수|신청)\s?\)?\s?)?기간/g)) {
    const rest = t.slice(m.index + m[0].length, m.index + m[0].length + 70), q = t.slice(m.index, m.index + m[0].length + 45);
    const w = new RegExp(`^[\\s:：)\\]|]*${YMD}[^~∼～〜가-힣]{0,14}(?:\\([가-힣]\\)|\\(?공고일\\)?)?[^~∼～〜가-힣]{0,14}[~∼～〜]\\s*(?:${YMD})?`).exec(rest);
    if (!w) { if (/^[\s:：)\]|]*(?:연중|상시|수시|공고|매월|월별|분기|별도|예산|선착순|\d)/.test(rest)) return null; continue; }
    if (!w[5] || (!w[4] && Number(w[5]) < Number(w[2]))) return null; // 끝날이 없거나 해를 넘김
    if (!add(w[4], w[5], w[3] ? w[6] : undefined, full(w[1]), q)) return null; // 시작이 달까지만이면 끝의 숫자는 다음 항목 번호(~ 12월 4. 지원내용)
  }
  for (const m of t.matchAll(new RegExp(`[~∼～〜]\\s*${YMD}\\s*[:：]\\s*(?:수시|상시)\\s?(?:모집|접수)`, 'g'))) if (!add(m[1], m[2]!, m[3], undefined, m[0])) return null;
  return last;
}
/** 한 해 넘게 지난 끝날은 지난해 글이거나 다른 뜻이라 안 쓴다 */
export const softPast = (html: string, today: string): string | null => {
  const w = softEnd(html, today);
  return w && w.end < today && w.end >= `${Number(today.slice(0, 4)) - 1}${today.slice(4)}` ? w.quote : null;
};
/** 신청은 소진시까지여도 지원이 끝나는 날을 못 박은 글(지원 완료 시점 2026년 10월 31일까지, 지원기간 협약일로부터 2026.10.30.까지). 그 날이 지났으면 신청해도 받을 것이 없다.
 * 끝날이 여럿이면 가장 늦은 것으로 보고, 시작일(뒤에 ~가 오는 날)과 해가 없는 날은 읽지 않는다 */
export function supportPast(html: string, today: string): string | null {
  const t = pageText(html).split(/이전\s?글|다음\s?글/)[0]!, floor = new Date(Date.parse(today) - 180 * 864e5).toISOString().slice(0, 10); // 반년 넘게 지난 끝날은 해를 잘못 적은 글일 수 있어 사람이 본다(4월에 올린 홈쇼핑 공고의 ‘25. 12. 31까지)
  let last: { end: string; quote: string } | null = null;
  const re = /(?:지원|사업|협약|수행|과제)\s?(?:완료\s?(?:시점|기한|일)|종료일|기간)[\s:：)\]※|]*(?:(?:협약|선정|계약|과제\s?수행)[가-힣\s]{0,8}(?:로?부터|이후|후|일|시점)?\s*)?[~∼～〜]?\s*(?:[‘’']?(\d{4}|\d{2})\s*[.년]\s*)(\d{1,2})\s*[.월]\s*(\d{1,2})\s*[.일]?\s*(?:\([가-힣]\))?\s*(?:까지|이내)/g;
  for (const m of t.matchAll(re)) {
    const end = `${m[1]!.length === 2 ? `20${m[1]}` : m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}`;
    if (!last || end > last.end) last = { end, quote: m[0].replace(/\s+/g, ' ').trim() };
  }
  if (!last || last.end >= today || last.end < floor) return null;
  // 다른 지원·사업 기간이 아직 남아 있으면(여러 사업을 묶은 글) 둔다
  const live = [...t.matchAll(/[~∼～〜]\s*(?:[‘’']?(\d{4}|\d{2})\s*[.\-년]\s*)(\d{1,2})\s*[.\-월]\s*(\d{1,2})/g)].some((m) => `${m[1]!.length === 2 ? `20${m[1]}` : m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}` >= today);
  return live ? null : `주최 ${last.quote}`;
}
/** 접수 기간이나 상시·소진시까지라는 말이 쪽에 있나. 없으면 그냥 받은 글이 비어 있는 것이라 브라우저로 다시 연다 */
export const saysWindow = (html: string): boolean => /(?:접수|신청|모집)\s?(?:기\s?간|기한|일정)\s*[:：|)]?\s*[‘'’`]?(?:\d|상시|수시|연중|공고일)|소진\s?시|(?:상시|수시)\s?(?:접수|모집)/.test(pageText(html));
/** 끝남 표시를 글이 아니라 목록에만 다는 곳(12/27 눌러서 확인). 지식재산보호원(koipa)은 같은 이름으로 다시 올려 어느 줄이 우리 글인지 못 가리므로 뺀다 */
export const LIST_ONLY = /^(?:www\.)?(?:utp|gwtp|gbia|dglabors|d-fmts|bsms|riia|50plus)\.(?:or\.kr|re\.kr)$|^global\.at\.or\.kr$/;
const softShut = (html: string, name: string, today: string) => { const q = /상시/.test(name) ? null : softPast(html, today); return q && `주최 ${q}`; };
/** 주최 쪽이 끝났으면 근거 문장, 아니면 null */
export const hostClosed = (url: string, name: string, html: string, today: string): string | null =>
  !isDetail(url) ? null : badgeShut(url, html) ?? cellPast(html, name, today) ?? softShut(html, name, today) ?? supportPast(html, today) ?? titleShut(html, name) ?? nearShut(html, name) ?? shutSentence(html);
