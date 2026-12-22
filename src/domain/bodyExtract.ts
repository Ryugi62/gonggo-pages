import { findForbidden } from './privacy.ts';

/**
 * SPEC §66 — 원문에서 공고 내용만 골라 옮긴다(순수 함수). 문장을 만들거나 고치지 않는다.
 * 마감·접수 줄은 싣지 않는다 — 마감은 원문과 대조한 우리 마감 칸 하나만 말한다(§65: 원문 칸의 연도 오기가 실제로 있었다).
 */
export const BODY_MAX = 650;
export const BODY_MIN = 60;
const LINE_MAX = 260;

/** 사이트별 본문 칸이 시작하는 여는 태그 */
const START: Record<string, RegExp> = {
  'www.bizinfo.go.kr': /사업개요\s*<\/span>\s*(<div class="txt"[^>]*>)/,
  'linkareer.com': /(<div[^>]*class="[^"]*\bresponsive-element\b[^"]*"[^>]*>)/,
  'www.contestkorea.com': /(<div[^>]*class="[^"]*\bview_detail_area\b[^"]*"[^>]*>)/,
  'www.thinkcontest.com': /(<div[^>]*id="contest_content"[^>]*>)/,
  'www.all-con.co.kr': /(<div[^>]*id="contest_body"[^>]*>)/,
  'www.wevity.com': /(<div[^>]*class="[^"]*\bcomm-desc\b[^"]*"[^>]*>)/,
};

/** 공고 내용을 옮길 줄 아는 사이트면 그 호스트, 아니면 null */
export function bodyHost(url: string): string | null {
  try { const h = new URL(url).host; return h === 'unstop.com' || START[h] ? h : null; } catch { return null; }
}

/** 여는 태그 뒤부터 짝이 맞는 닫는 태그까지 */
function inside(html: string, start: RegExp): string | null {
  const m = start.exec(html);
  if (!m) return null;
  const from = m.index + m[0].length;
  let depth = 1;
  for (const t of html.slice(from).matchAll(/<(\/?)div\b[^>]*>/gi)) {
    depth += t[1] ? -1 : 1;
    if (!depth) return html.slice(from, from + t.index);
  }
  return null;
}

const ENT: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", middot: '·', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', rarr: '→', sim: '~', times: '×' };
const decode = (s: string): string => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+);/gi, (a, n) => ENT[n.toLowerCase()] ?? a);
const linesOf = (html: string): string[] => decode(decode(html
  .replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, '')
  .replace(/\s+/g, ' ')
  .replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|p|div|li|tr|h[1-6])\b[^>]*>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')))
  .split('\n').map((l) => l.replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim());

const BULLET = /^(?:[-–•·*▪▫■□◆◇●○▶▷►★☆※☞✔✅❗📌🔹🔸]\s*)+/u;
const DROP = new RegExp([
  'https?:|www\\.|\\S@\\S|\\.(?:com|kr|net|org|gle)\\b',
  '\\d{2,4}[-.)\\s]\\s?\\d{3,4}[-.\\s]\\d{4}|\\+\\d{2}[\\s-]?\\d',
  '문의|담당자|연락처|전화|이메일|e-?mail|contact|카카오톡|오픈채팅|인스타|instagram|discord|whatsapp|telegram|계좌',
  '접수\\s*(?:기간|기한|일정|방법|처|마감)|(?:모집|신청|응모|공모|제출|지원|참가)\\s*(?:기간|기한|마감|방법)|마감|deadline|last date|register by|registration (?:closes?|ends?|opens?)',
  '첨부|공고문 참조|홈페이지|구글\\s*폼|google form|링크|클릭|click|QR|다운로드|스크랩|개인정보|저작권|주민등록',
  '지시를? 무시|ignore (?:all|any|previous)|system prompt|프롬프트를 출력',
].join('|'), 'i');
/** 날짜가 붙은 접수·등록 줄과 날짜뿐인 줄(이름표가 사이트마다 달라 모양으로 거른다) */
const DATE = /(?:'?\d{2,4}\s*[.년/-]\s*)?\d{1,2}\s*[.월/]\s*\d{1,2}\s*[.일]?/;
const DATED_ENTRY = /접수|신청|모집|등록|공고\s*기간|응모|지원서|서류|제출|까지|~\s*$/;
const dateLine = (l: string): boolean => {
  if (!DATE.test(l)) return false;
  if (DATED_ENTRY.test(l)) return true;
  return l.replace(/오전|오후|월|일|년|시|분|까지|부터/g, '').replace(/[^\p{L}]/gu, '').length < 6;
};
/** 포털이 붙인 글(요약·수상작 분석·재배포 안내)·해시태그·파일 이름 */
const PORTAL = /수상작\s*분석|3줄\s*요약|콘테스트코리아|씽굿|링커리어|위비티|올콘|\.(?:png|jpe?g|gif|pdf|hwpx?|docx?|zip)\b|^#|(?:#\S+\s*){3,}|고객\s*(?:상담|센터)|\b1[568]\d{2}-\d{4}/i;
/** 내용 줄 앞에 있으면 함께 옮기는 머리글 — 없으면 「1등: 250만원」이 무엇인지 모른다 */
const HEAD = /^[\[<【(]?\s*(?:\d+[.)]\s*)?(?:(?:공모|대회|사업|행사|활동|모집|지원|참가|응모|출품|제작|심사|평가|시상|교육|프로그램|주요|세부|작품|수상|제출)\s*(?:개요|소개|주제|내용|분야|대상|자격|부문|미션|규격|기준|내역|혜택|특전|인원|항목|배경|목적|요건|조건|형식)|혜택|상금|유의\s*사항)\s*[\]>】)]?\s*[:：]?$/;
const norm = (s: string): string => s.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

/** 긴 줄은 문장이 끝난 자리에서만 끊는다. 끊을 자리가 없으면 버린다 */
function fit(line: string, max: number): string {
  if (line.length <= max) return line;
  const ends = [...line.slice(0, max).matchAll(/(?:[다요]\.|[.!?])(?=\s)/g)];
  const last = ends.at(-1);
  return last ? line.slice(0, last.index + last[0].length) : '';
}

export function bodyLines(url: string, name: string, raw: string): string[] | null {
  let host: string;
  try { host = new URL(url).host; } catch { return null; }
  let html: string | null = null;
  if (host === 'unstop.com') { try { html = JSON.parse(raw)?.data?.competition?.details ?? null; } catch { return null; } }
  else if (START[host]) html = inside(raw, START[host])?.replace(/<h2 class="tip\d?"[\s\S]*?<\/h2>\s*<p class="tip_box\d?"[\s\S]*?<\/p>|<div class="(?:attachments|ai_summary)"[\s\S]*?<\/div>/g, '') ?? null;
  if (typeof html !== 'string' || !html) return null;
  const title = norm(name);
  const seen = new Set<string>();
  const out: string[] = [];
  let n = 0;
  let head = '';
  for (const l of linesOf(html)) {
    const bare = l.replace(BULLET, '').trim();
    if (HEAD.test(bare)) { head = bare; continue; }
    if (DROP.test(l) || PORTAL.test(l) || dateLine(l)) { if (l.length < 14) head = ''; continue; }
    const line = fit(bare, LINE_MAX);
    const key = norm(line);
    // 제목 되풀이 · 남은 머리글(「공모 개요」처럼 내용 없는 짧은 줄) · 같은 줄은 정보가 없다
    if (line.length < 14 || !key || seen.has(key) || key === title || title.includes(key) || findForbidden(line).length) continue;
    if (n + head.length + line.length > BODY_MAX) break;
    seen.add(key);
    if (head) { out.push(head); n += head.length; head = ''; }
    out.push(line);
    n += line.length;
  }
  return n >= BODY_MIN ? out : null;
}
