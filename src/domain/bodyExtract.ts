import { findForbidden } from './privacy.ts';

/**
 * SPEC §66 — 원문에서 공고 내용만 골라 옮긴다(순수 함수). 문장을 만들거나 고치지 않는다.
 * 마감·접수 줄은 싣지 않는다 — 마감은 원문과 대조한 우리 마감 칸 하나만 말한다(§65: 원문 칸의 연도 오기가 실제로 있었다).
 */
export const BODY_MAX = 650;
export const BODY_MIN = 60;
const LINE_MAX = 260;
/** 이름표 묶음은 가운데서 끊지 않는다 — 앞이 짧으면 여기까지는 넘겨서라도 통째로 싣는다 */
const SECTION_MAX = 950;
/** 옮긴 줄 가운데 이름표(「공모 주제」)를 가리는 앞머리 — 화면은 떼고 소제목으로 그린다 */
export const HEAD_MARK = '## ';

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

const ENT: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", middot: '·', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', rarr: '→', sim: '~', times: '×', sup1: '¹', sup2: '²', sup3: '³', frac12: '½', deg: '°', plusmn: '±', eacute: 'é', egrave: 'è', ecirc: 'ê', aacute: 'á', agrave: 'à', acirc: 'â', auml: 'ä', aring: 'å', ccedil: 'ç', iacute: 'í', ntilde: 'ñ', oacute: 'ó', ocirc: 'ô', ouml: 'ö', oslash: 'ø', uacute: 'ú', uuml: 'ü', szlig: 'ß', euro: '€', pound: '£', yen: '¥', copy: '©', reg: '®', trade: '™', laquo: '«', raquo: '»', ge: '≥', le: '≤', ne: '≠', infin: '∞', check: '✓', ensp: ' ', emsp: ' ', thinsp: ' ', zwj: '', zwnj: '', shy: '', lrm: '', rlm: '' };
const decode = (s: string): string => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+\d*);/gi, (a, n) => ENT[n] ?? ENT[n.toLowerCase()] ?? a);
/** 원문의 한 줄 — mark: 원문이 제목으로 표시한 줄(h 태그 2 · 줄 전체 굵게 1 · 없음 0) */
type Raw = { text: string; mark: 0 | 1 | 2 };
function linesOf(html: string): Raw[] {
  let bold = 0;
  return decode(decode(html
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<h[1-6]\b[^>]*>/gi, '\n\u0001').replace(/<(?:strong|b)(?:\s[^>]*)?>/gi, '\u0002').replace(/<\/(?:strong|b)>/gi, '\u0003')
    .replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|p|div|li|tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')))
    .split('\n').map((l) => {
      let plain = '';
      for (const c of l) { if (c === '\u0002') bold++; else if (c === '\u0003') bold = Math.max(0, bold - 1); else if (!bold) plain += c; }
      const text = l.replace(/[\u0001-\u0003\u200b-\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      return { text, mark: l.includes('\u0001') ? 2 : /[\p{L}\p{N}]/u.test(plain) ? 0 : 1 };
    });
}

const BULLET = /^(?:[-–•·*◈❍❏❖➤➡▪▫■□◆◇●○▶▷►★☆※☞✔✅❗📌🔹🔸]\s*|\p{Extended_Pictographic}\uFE0F?\s*)+/u;
const ADDRESS = 'https?:|www\\.|\\S@\\S|\\w\\.(?:com|kr|net|org|gle|in|io|me)\\b|\\d{2,4}[-.)\\s]\\s?\\d{3,4}[-.\\s]\\d{4}|\\+\\d{2}[\\s-]?\\d';
/** 주소·전화가 든 줄 — 어디서든 싣지 않는다 */
const HARD = new RegExp(ADDRESS, 'i');
/** 이름표 없는 글에서만 거르는 낱말 — 이름표 밑의 「1. 지원서 (첨부파일 참조)」는 답이다 */
const SOFT = new RegExp([
  '문의|담당자|연락처|전화|이메일|e-?mail|contact|카카오톡|오픈채팅|인스타|instagram|discord|whatsapp|telegram',
  '접수\\s*(?:기간|기한|일정|방법|처|마감)|(?:모집|신청|응모|공모|제출|지원|참가)\\s*(?:기간|기한|마감|방법)|마감',
  '첨부|공고문 참조|홈페이지|구글\\s*폼|google form|링크|클릭|click|QR|다운로드|스크랩|개인정보|저작권|주민등록',
].join('|'), 'i');
/** 답이 아니라서 빼도 묶음이 성한 줄 — 입금 계좌 · 접수 날짜·문의 이름표가 붙은 줄 · 지시문 */
const ASIDE = new RegExp([
  '계좌|^\\W*(?:예금주|입금자명)|(?:은행|뱅크|농협|신협|우체국|새마을금고)[^\\d]{0,6}\\d[\\d-]{8,}',
  '^\\W*(?:\\d{1,2}[.)]\\s*)?(?:(?:접수|모집|신청|응모|공모|제출|지원|참가|공고|등록|서류\\s*접수|사전\\s*등록)\\s*(?:기간|기한|마감(?:일)?)|마감(?:일|\\s*일시)?|문의(?:처|\\s*사항)?|담당자?|연락처|전화(?:번호)?|카카오톡|인스타그램|대표\\s*메일)\\s*(?:[:：·]|$|\\d)',
  '^\\W*(?:[\\w ]{0,24}deadline|last date|registrations? (?:closes?|ends?|opens?|starts?|deadline|dates?))\\b[^:]{0,20}(?::|$|\\d)|register by|(?:deadline|last date).*\\d',
  '지시를? 무시|ignore (?:all|any|previous)|system prompt|프롬프트를 출력',
].join('|'), 'i');
const URLISH = String.raw`(?:https?:\/\/\S+?|www\.\S+?|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|[\w-]+(?:\.[\w-]+)*\.(?:com|kr|net|org|gle|in|io|me)(?:\/\S*?)?)`;
/** 괄호 안이나 줄 끝에 붙은 주소만 떼면 나머지는 온전한 원문이다. 문장 가운데 주소는 떼면 말이 깨져 그대로 둔다(→ 그 줄은 못 옮김) */
const stripAddress = (l: string): string => l
  .replace(new RegExp(String.raw`\s*[(\[<]\s*(?:[^()\[\]<>]{0,12}[:：]\s*)?${URLISH}\s*[)\]>]`, 'gi'), '')
  .replace(new RegExp(String.raw`([가-힣)]|[:：→>])\s*${URLISH}\s*$`, 'i'), '$1')
  .replace(/\s*\([^()]{0,12}[:：]\s*\)/g, '').replace(/\s*\(\s*\)/g, '').trim();
/** 날짜가 붙은 접수·등록 줄과 날짜뿐인 줄(이름표가 사이트마다 달라 모양으로 거른다) */
const DATE = /(?:'?\d{2,4}\s*[.년/-]\s*)?\d{1,2}\s*[.월/]\s*\d{1,2}\s*[.일]?/;
const DATED_ENTRY = /접수|신청|모집|등록|공고\s*기간|응모|지원서|서류|제출|까지|~\s*$/;
const dateLine = (l: string): boolean => {
  if (!DATE.test(l)) return false;
  if (DATED_ENTRY.test(l)) return true;
  return l.replace(/오전|오후|월|일|년|시|분|까지|부터/g, '').replace(/[^\p{L}]/gu, '').length < 6;
};
/** 포털이 붙인 글(요약·수상작 분석·재배포 안내)·해시태그·파일 이름 */
const PORTAL = /수상작\s*분석|3줄\s*요약|콘테스트코리아|씽굿|링커리어|위비티|올콘|^#|(?:#\S+\s*){3,}|고객\s*(?:상담|센터)|\b1[568]\d{2}-\d{4}/i;
const FILE = /\.(?:png|jpe?g|gif|pdf|hwpx?|docx?|zip)\b/i;
/** 내용 줄 앞에 있으면 함께 옮기는 머리글 — 없으면 「1등: 250만원」이 무엇인지, 「제한 없음」이 무엇에 대한 답인지 모른다 */
const HEAD = /^(?:공모|대회|사업|행사|활동|모집|지원|참가|참여|응모|출품|제작|심사|평가|시상|수상|교육|주요|세부|작품|제출|결과|신청|선발|운영|전시|공연|진행)(?:개요|소개|주제|내용|분야|대상|자격|부문|미션|규격|기준|내역|혜택|특전|인원|항목|배경|목적|요건|조건|형식|방법|일정|발표|프로그램|활동|서류|자료|안내|규모|기간|기한|마감|장소|절차)$|^(?:혜택|상금|장르|주제|시상|원고량|분량|일정|발표|참가비|심사위원|제출물|준비물|유의사항|주의사항|우대사항|참고사항|장소|일시|마감|접수(?:기간|기한|일정|방법|처|마감|안내)?|문의(?:처|사항)?)$/;
/** 덜 알려진 이름표 — 글머리표(-)가 붙었으면 내용 줄로 본다 */
const HEAD_LOOSE = /^[가-힣·및/]{1,10}(?:개요|주제|내용|대상|인원|조건|분야|자격|부문|규격|기준|내역|혜택|특전|요건|형식|방법|일정|발표|사항|안내|규모|기간|기한|마감|서류|자료|배역|순서|규정|확인)$|^(?:심사평|출품수|예선|본선|결선)$/;
const HEAD_EN = /^(?:eligibility(?: criteria)?|(?:general )?rules(?: (?:and|&) \w+)?|(?:general )?guidelines(?: (?:and|&) \w+)?|(?:rules|guidelines) (?:of|for) the \w+|prizes?|awards?|rewards?|(?:\w+ )?format|(?:judging|evaluation) criteria(?: includes?)?|themes?|tracks?|problem statements?|overview|about(?: the)? [\w ]{3,24}|(?:event|competition) (?:details|structure|overview|description)|team (?:size|composition|formation|structure)|rounds?|structure|(?:important |key )?dates|timeline|how (?:it works|to participate|to take part)|what to submit|submission(?:s| guidelines| requirements)?|perks|benefits|contact(?: us)?|note)$/i;
const SKIP_HEAD = /^(?!공연|연습|전시|교육|행사|활동|운영).*기간|기한|마감|문의|^접수(?!방법)|dates|timeline|contact/i;
const cleanHead = (bare: string): string => bare.replace(/^[[<【(]\s*([^\]>】)]+?)\s*[\]>】)]\s*[:：]?$/, '$1').replace(/^(?:\d+|[가-하]|[ⅠⅡⅢⅣⅤ])[.)]\s*/, '').replace(/\s*[:：]\s*$/, '');
/** 이름표면 화면에 보일 글, 아니면 null. 뒤에 붙은 짧은 괄호(「시상 내역 (총 100만 원)」)는 이름표의 일부다 */
function headOf(line: string): string | null {
  const bare = line.replace(BULLET, '').trim();
  const text = cleanHead(bare);
  const core = text.replace(/\s*\([^()]{1,30}\)$/, '');
  const key = core.replace(/\s/g, '');
  if (text.length > 44 || !key) return null;
  if (/^\[[^\]]{2,14}\]$/.test(bare) && /[가-힣]/.test(bare)) return text; // 「[사용 교재]」처럼 줄 전체가 대괄호
  if (HEAD.test(key) || HEAD_EN.test(core) || (HEAD_LOOSE.test(key) && !/^[-–·•*]/.test(line))) return text;
  return null;
}
/** 주최가 채우지 않은 작성 안내 견본 · 뜻 없는 인사 */
const FILLER = /^mention (?:all )?the\b|allowed or not\.?$|^the number of questions|^duration of the rounds|opportunity you are listing|^.{0,24}(?:많은|뜨거운)\s*(?:관심|참여|신청|응모|지원).{0,24}(?:바랍니다|부탁|바라며).{0,8}$/i;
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
  const all = linesOf(html).filter((l) => l.text);
  const korean = all.map((l) => l.text).join('').match(/[가-힣]/g)?.length ?? 0;
  const seen = new Set<string>();
  const secs: Section[] = [{ head: null, items: [] }];
  let skip = 0; // 접수 기간·문의 절에서 건너뛸 남은 줄 — 다음 이름표를 못 알아봐도 뒤 글까지 잃지 않게 네 줄만
  const heads = headsOf(all);
  for (const [i, { text }] of all.entries()) {
    let sec = secs.at(-1)!;
    const h = heads[i];
    // 이름표가 연달아 오면 뒤의 것이 원문 표시로만 알아본 이름표일 때 앞 이름표의 첫 내용으로 둔다(「시상 내역」 → 「대상」)
    if (h && !(h.soft && !skip && sec.head && !sec.items.length)) {
      skip = SKIP_HEAD.test(h.text.replace(/\s/g, '')) ? 4 : 0;
      secs.push(skip || PORTAL.test(h.text) || HARD.test(h.text) || findForbidden(h.text).length ? { head: null, items: [], stray: true } : { head: h.text, items: [] });
      continue;
    }
    if (skip) { skip--; continue; }
    if (/^AI\s*(?:해시태그|\d+줄)|^해시태그/.test(text)) { secs.push({ head: null, items: [], stray: true }); continue; }
    sec = secs.at(-1)!;
    const got = judge(text, sec.head, korean > 40);
    if (got.line !== undefined) {
      const key = norm(got.line);
      if (key === title || (!sec.head && (got.line.length < 14 && !/[:：]$/.test(got.line) || seen.has(key) || title.includes(key)))) got.line = undefined; // 제목 되풀이 · 이름표 없는 짧은 줄 · 같은 줄은 정보가 없다
      else seen.add(key);
    }
    sec.items.push(got);
  }
  const out: string[] = [];
  let n = 0;
  for (const sec of secs) {
    if (sec.stray && out.some((l) => l.startsWith(HEAD_MARK))) continue; // 이름표를 잃은 글이 앞 이름표의 답으로 읽히지 않게
    const lines = whole(sec);
    if (!lines.length) continue;
    const size = (sec.head?.length ?? 0) + lines.join('').length;
    if (sec.head) {
      if (n + size > BODY_MAX && !(n <= 450 && n + size <= SECTION_MAX)) continue; // 가운데서 끊지 않는다 — 넘치는 묶음은 빼고 뒤의 짧은 묶음을 싣는다
      out.push(HEAD_MARK + sec.head, ...lines);
      n += size;
      continue;
    }
    for (const line of lines) {
      if (n + line.length > BODY_MAX) { // 줄바꿈으로 나뉜 문장의 앞 토막만 남으면 던다
        while (out.length && !out.at(-1)!.startsWith(HEAD_MARK) && /[가-힣](?:는|은|을|를|의|에|와|과|및|도록|하여|으로|시점에)$|[,，:：]$/.test(out.at(-1)!)) n -= out.pop()!.length;
        break;
      }
      out.push(line);
      n += line.length;
    }
  }
  return n >= BODY_MIN ? out : null;
}

/** line: 옮길 줄 · lost: 답인데 못 옮김(묶음이 성하지 않다) · 둘 다 없으면 답이 아니라 뺀 줄 */
type Item = { line?: string; lost?: boolean; num?: boolean; address?: boolean };
type Section = { head: string | null; items: Item[]; stray?: boolean };
const NUM = /^(?:\(?\d{1,2}[.)](?!\d)|[①-⑳])\s*/;
const AWARD = /^(?:대상|최우수|우수|장려|특별|금상|은상|동상|입선|가작|\S{1,8}상(?:\s|$|\()|\d+\s*(?:등|위|st|nd|rd|th))/;
const METHOD = /(?:접수|신청|지원|응모|참가|참여|제출)\s*방법/;
const ROUTE = /메일|온라인|홈페이지|누리집|우편|방문|폼|제출|접수|신청/;

/** 줄마다 이름표인지 — soft: 낱말이 아니라 원문의 표시(h·굵게·■·끝의 「:」)로 알아봄 */
function headsOf(all: readonly Raw[]): ({ text: string; soft: boolean } | null)[] {
  const glyph = (t: string) => /^[■●◆▣◈❍❏❖□◎▶]/u.exec(t)?.[0];
  const known = all.map((l) => headOf(l.text));
  const tops = new Set(['■', ...all.flatMap((l, i) => (known[i] && glyph(l.text)) || [])]); // 아는 이름표에 붙은 기호 = 이 글의 제목 기호
  const boldDoc = all.filter((l) => l.mark === 1).length > all.length * 0.5;
  const soft = all.map(({ text, mark }, i) => {
    const bare = text.replace(BULLET, '').trim(), t = cleanHead(bare);
    if (!t || t.length > 44 || /[.!。]$|[다요]$/.test(t) || /\S\s*[:：]\s*\S/.test(t) || AWARD.test(t) || !/\p{L}/u.test(t)) return null;
    if (mark === 2) return t;
    if (NUM.test(bare) && [all[i - 1], all[i + 1]].some((x) => x && NUM.test(x.text.replace(BULLET, '').trim()))) return null; // 번호 목록 가운데 굵은 한 줄
    const byGlyph = tops.has(glyph(text) ?? '') && t.length <= 24 && !/\d/.test(t);
    const byColon = /[:：]$/.test(bare) && !/^[-–·•*○]/.test(text);
    return byGlyph || byColon || (mark === 1 && !boldDoc && !/\d/.test(t)) ? t : null;
  });
  return all.map((l, i) => {
    if (known[i]) return { text: known[i]!, soft: false };
    if (!soft[i]) return null;
    return l.mark === 2 || (i + 1 < all.length && !known[i + 1] && !soft[i + 1]) ? { text: soft[i]!, soft: l.mark !== 2 } : null; // 바로 뒤가 또 이름표면 내용 줄이다
  });
}

function judge(l: string, head: string | null, koreanDoc: boolean): Item {
  const bare = l.replace(BULLET, '').trim();
  const num = NUM.test(bare);
  const none: Item = { num }, lost: Item = { num, lost: true };
  if (head && /\d\s*(?:만\s*)?(?:원|엔|달러)/.test(bare) && !/계좌/.test(bare) && DATE.test(bare) && DATED_ENTRY.test(bare)) return lost; // 「얼리버드 접수: 12월 31일까지 / 200,000원」 — 날짜는 못 싣는데 값은 답이다
  if (PORTAL.test(l) || FILLER.test(l) || ASIDE.test(l)) return none;
  if (FILE.test(l) && (!head || !/\s/.test(bare))) return none;
  if (koreanDoc && bare.length > 24 && !/[가-힣]/.test(bare)) return HARD.test(bare) ? { num, address: true } : none; // 한국어 공고 뒤에 덧붙은 영어 되풀이
  const cut = stripAddress(bare);
  if (cut !== bare && (!/\p{L}/u.test(cut) || /[:：→>]$/.test(cut)) || new RegExp(`^${URLISH}$`, 'i').test(bare)) return { num, address: true };
  if (HARD.test(cut)) return lost;
  if (!head && dateLine(cut)) return none;
  if (!head && SOFT.test(cut)) return num ? lost : none;
  if (head && DATE.test(cut) && !/^(?:공연|연습|전시|교육|행사|활동|운영)/.test(head)) {
    const plan = /일정/.test(head);
    if (DATED_ENTRY.test(cut) && /접수|신청|모집|등록|응모|제출|까지|마감|~\s*$/.test(cut)) return plan || /^[^:：]{1,16}[:：]/.test(cut) ? none : lost; // 마감은 우리 마감 칸 하나만 말한다
    if (plan && !/[:：]/.test(cut) && dateLine(cut)) return none; // 무엇의 날짜인지 이름이 없다
  }
  if (!/\p{L}/u.test(cut) && !(head && /\d/.test(cut))) return none;
  const line = fit(cut, LINE_MAX);
  return !line || findForbidden(line).length ? lost : { line, num };
}

/** 한 묶음에서 실을 줄 — 답을 하나라도 못 옮겼으면 묶음째 뺀다(남은 줄이 전부처럼 읽힌다) */
function whole({ head, items }: Section): string[] {
  if (head && items.some((x) => x.lost)) return [];
  const first = items.findIndex((x) => x.line !== undefined);
  if (head && first > 0 && !/일정|dates|timeline/i.test(head) && !/^[^:：]{1,20}\s?[:：]/.test(items[first].line!)) return []; // 첫 답을 뺐으면 다음 줄이 그 답으로 읽힌다
  const lostNum = items.some((x) => x.lost && x.num);
  const renum = items.some((x) => x.num && x.line === undefined); // 일부러 뺀 줄 때문에 번호가 건너뛴다
  const kept = items.filter((x, i) => x.line !== undefined && !(lostNum && x.num)
    && !(/[:：]$/.test(x.line) && items[i + 1]?.line === undefined)).map((x) => (renum ? x.line!.replace(NUM, '') : x.line!));
  while (kept.length && /[:：]$/.test(kept.at(-1)!)) kept.pop();
  if (head && METHOD.test(head) && items.some((x) => x.address) && !kept.some((l) => ROUTE.test(l) && !/불가|않/.test(l))) return []; // 「방문접수 불가」만 남기지 않는다
  return kept;
}
