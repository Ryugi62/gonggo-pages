import { findForbidden } from './privacy.ts';
import { flattenTables, LOST_MARK, ROW_MARK } from './bodyTable.ts';

/**
 * SPEC §66 — 원문에서 공고 내용만 골라 옮긴다(순수 함수). 문장을 만들거나 고치지 않는다.
 * 마감·접수 줄은 싣지 않는다 — 마감은 원문과 대조한 우리 마감 칸 하나만 말한다(§65: 원문 칸의 연도 오기가 실제로 있었다).
 */
export const BODY_MAX = 900;
export const BODY_MIN = 60;
const LINE_MAX = 420;
/** 이름표 묶음은 가운데서 끊지 않는다 — 앞이 짧으면 여기까지는 넘겨서라도 통째로 싣는다 */
const SECTION_MAX = 1200;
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

/**
 * SPEC §115 — 칸이 나뉜 사이트의 원문을 「이름표 + 글」로 모은다. 글은 고치지 않고 어느 칸을 읽을지만 정한다.
 * K-Startup: 소개 글, 신청대상, 제외대상, 지원내용, 기관이 이름을 붙인 칸(「교육안내」), 제출서류, 선정절차. 포털이 모든 공고에 붙이는 안내 줄(dot_list bl)과 신청기간, 문의처는 읽지 않는다.
 */
function kstartupHtml(raw: string): string | null {
  const page = raw.replace(/<!--[\s\S]*?-->/g, '');
  const from = page.indexOf('information_box-wrap'), to = page.indexOf('class="guide_wrap"', from);
  if (from < 0) return null;
  const all = page.slice(from, to < 0 ? undefined : to), parts = all.split(/<div class="information_list">/);
  const text = (s: string) => s.replace(/<[^>]+>|&nbsp;|\s/g, '').replace(/^[-–.·]+$/, '');
  const intro = /<div class="box_inner">[\s\S]*?<p class="txt">([\s\S]*?)<\/p>/.exec(parts[0]!)?.[1] ?? '';
  const got = new Map<string, string>(), own: string[] = [];
  for (const part of parts.slice(1)) {
    const title = text(/<p class="title">([\s\S]*?)<\/p>/.exec(part)?.[1] ?? '');
    const cells = part.split(/<li class="(?=dot_list)/).slice(1).filter((c) => !/^dot_list bl"/.test(c));
    if (title === '신청방법및대상') {
      for (const c of cells) {
        const m = /<p class="tit">([\s\S]*?)<\/p>\s*<p class="txt"[^>]*>([\s\S]*?)<\/p>/.exec(c);
        if (m && /^(?:신청|제외)대상$/.test(text(m[1]!)) && text(m[2]!)) got.set(text(m[1]!), m[2]!);
      }
    } else if (title && !KS_PART[title] && !/문의|수정내용/.test(title)) { // 기관이 이름을 붙인 칸(「교육안내」) — 묶음마다 이름표가 따로 있다
      for (const c of cells) {
        const [tit, ...rest] = [...c.matchAll(/<p class="(?:tit|txt|list)">([\s\S]*?)<\/p>/g)].map((m) => m[1]!).filter(text);
        if (tit) own.push(rest.length ? `<h3>${tit}</h3><p>${rest.join('<br/>')}</p>` : `<h3>${/<p class="title">([\s\S]*?)<\/p>/.exec(part)![1]}</h3><p>${tit}</p>`);
      }
    } else if (KS_PART[title]) {
      const body = cells.flatMap((c) => [...c.matchAll(/<p class="(?:tit|list)">([\s\S]*?)<\/p>/g)].map((m) => m[1]!)).filter(text).join('<br/>');
      if (body) got.set(title, body);
    }
  }
  const out = Object.entries(KS_PART).flatMap(([k, head]) => [...(got.has(k) ? [`<h3>${head}</h3><p>${got.get(k)}</p>`] : []), ...(k === '지원내용' ? own : [])]);
  return text(intro) || out.length ? `<p>${intro}</p>${out.join('')}` : null;
}
const KS_PART: Record<string, string> = { 신청대상: '신청 대상', 제외대상: '제외 대상', 지원내용: '지원 내용', 제출서류: '제출 서류', 선정절차및평가방법: '선정 절차' };
/** 캠퍼스픽: 화면이 읽는 자료(__INITIAL_STATE__)의 소개 글. 줄바꿈만 있는 보통 글이다 */
function campuspickHtml(raw: string): string | null {
  const json = /<script id="__INITIAL_STATE__"[^>]*>([\s\S]*?)<\/script>/.exec(raw)?.[1];
  if (!json) return null;
  try {
    const text: unknown = JSON.parse(json)?.activity?.description;
    return typeof text === 'string' && text.trim() ? text.replace(/&(?!#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>') : null;
  } catch { return null; }
}
const CELLS: Record<string, (raw: string) => string | null> = { 'www.k-startup.go.kr': kstartupHtml, 'www.campuspick.com': campuspickHtml };

/** 공고 내용을 옮길 줄 아는 사이트면 그 호스트, 아니면 null */
export function bodyHost(url: string): string | null {
  try { const h = new URL(url).host; return h === 'unstop.com' || START[h] || CELLS[h] ? h : null; } catch { return null; }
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
/** 원문의 한 줄 — mark: 원문이 제목으로 표시한 줄(h 태그 2 · 줄 전체 굵게 1 · 없음 0) · li: 목록 칸의 첫 줄 · row: 표의 한 행 · lost: 못 읽은 표 */
type Raw = { text: string; mark: 0 | 1 | 2; li: boolean; row: boolean; lost: boolean };
function linesOf(html: string): Raw[] {
  let bold = 0, li = false;
  return decode(decode(flattenTables(html.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, ''), decode)
    .replace(/\s+/g, ' ')
    .replace(/<h[1-6]\b[^>]*>/gi, '\n\u0001').replace(/<(?:strong|b)(?:\s[^>]*)?>/gi, '\u0002').replace(/<\/(?:strong|b)>/gi, '\u0003').replace(/<li\b[^>]*>/gi, '\n\u0005')
    .replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|p|div|tr)\b[^>]*>/gi, '\n')
    .replace(/<\/?(?:span|font|em|i|u|a|mark|small|o:p)\b[^>]*>/gi, '') // 글자 꾸밈은 띄어쓰기가 아니다(「₹25,<b>000</b>」)
    .replace(/<[^>]+>/g, ' ')))
    .split('\n').map((l) => {
      let plain = '';
      for (const c of l) { if (c === '\u0002') bold++; else if (c === '\u0003') bold = Math.max(0, bold - 1); else if (!bold) plain += c; }
      const text = l.replace(/[\u0001-\u0006\u200b-\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      if (l.includes('\u0005')) li = true;
      const raw: Raw = { text, mark: l.includes('\u0001') ? 2 : /[\p{L}\p{N}]/u.test(plain) ? 0 : 1, li, row: l.includes(ROW_MARK), lost: l.includes(LOST_MARK) };
      if (text) li = false;
      return raw;
    });
}

const BULLET = /^(?:\.\s+|[-–•·*⁃￭✓∙◦‧▢∎\uFE0F◈❍❏❖➤➡▪▫■□◆◇●○▶▷►★☆※☞✔✅❗📌🔹🔸]\s*|\p{Extended_Pictographic}\uFE0F?\s*)+/u;
const ADDRESS = 'https?:|www\\.|\\S@\\S|\\w\\.(?:com|kr|net|org|gle|in|io|me)\\b|\\d{2,4}[-.)\\s]\\s?\\d{3,4}[-.\\s]\\d{4}|\\+\\d{2}[\\s-]?\\d';
/** 주소·전화가 든 줄 — 어디서든 싣지 않는다 */
const HARD = new RegExp(ADDRESS, 'i');
/** 이름표 없는 글에서만 거르는 줄 — 연락·접수 방법 이름표와 누를 것을 가리키는 말. 「마감」「주민등록」 같은 낱말만으로는 빼지 않는다(12/22 채점: 나이·거주 조건이 사라짐) */
const SOFT = new RegExp([
  '^[^\\p{L}\\p{N}]*(?:문의|담당자|연락처|전화|이메일|e-?mail|contact|카카오톡|인스타|(?:접수|신청|응모|제출|지원|참가)\\s*(?:방법|처|일정)\\s*(?:[:：]|$))',
  '오픈채팅|instagram|discord|whatsapp|telegram|첨부\\s*(?:된|파일|서류|문서)|공고문\\s*참조|구글\\s*폼|google form|링크|클릭|\\bclick|\\bQR|다운로드|스크랩',
].join('|'), 'iu');
/** 낼 수 있는지를 가르는 말 — 이런 줄을 못 옮기면 이어진 목록도 성하지 않다 */
const COND = /이상|이하|미만|이내|한함|제외|불가|가능|필수|자격|대상|보유|소재|거주|기준/;
/** 답이 아니라서 빼도 묶음이 성한 줄 — 입금 계좌 · 접수 날짜·문의 이름표가 붙은 줄 · 지시문 */
const LEAD = '^[^\\p{L}\\p{N}]*(?:\\d{1,2}[.)]\\s*)?';
const ASIDE = new RegExp([
  '계좌|^[^\\p{L}\\p{N}]*(?:예금주|입금자명)|(?:은행|뱅크|농협|신협|우체국|새마을금고)[^\\d]{0,6}\\d[\\d-]{8,}',
  `${LEAD}(?:[가-힣]{1,6}\\s*)?(?:(?:접수|모집|신청|응모|공모|제출|지원|참가|공고|등록)\\s*(?:기간|기한|마감(?:일)?)|마감(?:일|\\s*일시)?|문의(?:처|\\s*사항)?|담당자?|연락처|전화(?:번호)?)\\s*[:：]`,
  `${LEAD}(?:(?:접수|모집|신청|응모|공모|제출|지원|참가|공고|등록|서류\\s*접수|사전\\s*등록)\\s*(?:기간|기한|마감(?:일)?)|마감(?:일|\\s*일시)?|문의(?:처|\\s*사항)?|담당자?|연락처|전화(?:번호)?)\\s*(?:[:：·]|$|\\d)`,
  `${LEAD}(?:카카오톡|인스타그램|대표\\s*메일)\\s*(?:$|[:：·]\\s*\\S*$)`,
  '^[^\\p{L}\\p{N}]*(?:[A-Za-z ]{0,24}deadline|last date|registrations? (?:closes?|ends?|opens?|starts?|deadline|dates?))\\b[^:]{0,20}(?::|$|\\d)|register by|(?:deadline|last date).*\\d',
  '^[^\\p{L}\\p{N}]*instagram\\s*[:：]|^@[\\w.]+$',
  '지시를? 무시|ignore (?:all|any|previous)|system prompt|프롬프트를 출력',
].join('|'), 'iu');
const URLISH = String.raw`(?:https?:\/\/\S+?|www\.\S+?|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|[\w-]+(?:\.[\w-]+)*\.(?:com|kr|net|org|gle|in|io|me)(?:\/\S*?)?)`;
/** 괄호 안이나 줄 끝에 붙은 주소만 떼면 나머지는 온전한 원문이다. 문장 가운데 주소는 떼면 말이 깨져 그대로 둔다(→ 그 줄은 못 옮김) */
const stripAddress = (l: string): string => l
  .replace(new RegExp(String.raw`\s*[(\[<]\s*(?:[^()\[\]<>]{0,12}[:：]\s*)?${URLISH}\s*[)\]>]`, 'gi'), '')
  .replace(new RegExp(String.raw`([가-힣)]|[:：→>])\s*${URLISH}\s*$`, 'i'), '$1')
  .replace(/\s*\([^()]{0,12}[:：]\s*\)/g, '').replace(/\s*\(\s*\)/g, '').trim();
/** 날짜가 붙은 접수·등록 줄과 날짜뿐인 줄(이름표가 사이트마다 달라 모양으로 거른다). 「A4 약 1.3매」「평점 3.5 이상」은 날짜가 아니다 */
const DATES = /(?:('?\d{2,4})\s*[.년/-]\s*)?(?<!\d)(\d{1,2})\s*([.월/])\s*(\d{1,2})(?!\d)/g;
const hasDate = (l: string): boolean => [...l.matchAll(DATES)].some((m) => {
  if (+m[2] < 1 || +m[2] > 12 || +m[4] < 1 || +m[4] > 31) return false;
  if (m[3] !== '.' || m[1] || /\.\s/.test(m[0])) return true;
  return !/^\s*(?:[매배점쪽장억만천%"”]|이상|이하|미만|이내|초과|\/\s*\d|시간|개월|년|인치|[ckm]?m\b|[MGK]B|버전)/i.test(l.slice(m.index + m[0].length)) && !/(?:약|평점|학점|평균|성적|버전|v|ver\.?)\s*$/i.test(l.slice(0, m.index));
});
const DATED_ENTRY = /접수|신청|모집|등록|공고\s*기간|응모|지원서|서류|제출|까지|~\s*$/;
const dateLine = (l: string): boolean => {
  if (!hasDate(l)) return false;
  if (/이상|이하|이전|이후|출생|기준/.test(l) && !/~|까지/.test(l) || /현재\s*까지/.test(l) || l.replace(/[^\p{L}]/gu, '').length > 15 && !/접수|신청|모집|등록|응모|제출|공고\s*기간|마감/.test(l)) return false; // 「2026년 12월 1일 이전에 등록한 기업」은 조건이다
  if (DATED_ENTRY.test(l)) return true;
  return l.replace(/오전|오후|월|일|년|시|분|까지|부터/g, '').replace(/[^\p{L}]/gu, '').length < 6;
};
/** 포털이 붙인 글(요약·수상작 분석·재배포 안내)·해시태그·파일 이름 */
const PORTAL = /수상작\s*분석|3줄\s*요약|콘테스트코리아|씽굿|링커리어|위비티|올콘|^#|고객\s*(?:상담|센터)/i;
const HOTLINE = /\b1[568]\d{2}-\d{4}/;
/** 누를 수 없는 단추 글 */
const BUTTON = /^\W*자세한.{0,24}참조\W*$|(?:상세|바로|자세히|전문)\s*보기$|^(?:공모전\s*)?(?:참가|지원|신청)\s*(?:신청|하기)$/;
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
const FILLER = /^mention (?:all the\b|the (?:guidelines|rules|eligibility)\b)|allowed or not\.?$|^the number of questions|^duration of the rounds\W*$|opportunity you are listing|^.{0,24}(?:많은|뜨거운)\s*(?:관심|참여|신청|응모|지원).{0,24}(?:바랍니다|부탁|바라며).{0,8}$/i;
const norm = (s: string): string => s.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

/** 긴 줄은 문장이 끝난 자리에서만 끊는다. 끊을 자리가 없으면 버린다 */
function fit(line: string, max: number): string {
  if (line.length <= max) return line;
  const ends = [...line.slice(0, max).matchAll(/(?:[다요]\.|[.!?])(?=\s)/g)];
  const last = ends.at(-1);
  return last ? line.slice(0, last.index + last[0].length) : '';
}

/** 원문에서 공고 본문 칸만 */
function bodyHtml(url: string, raw: string): string | null {
  let host: string;
  try { host = new URL(url).host; } catch { return null; }
  let html: string | null = null;
  if (host === 'unstop.com') { try { html = JSON.parse(raw)?.data?.competition?.details ?? null; } catch { return null; } }
  else if (CELLS[host]) html = CELLS[host](raw);
  else if (START[host]) html = inside(raw, START[host])?.replace(/<h2 class="tip\d?"[\s\S]*?<\/h2>\s*<p class="tip_box\d?"[\s\S]*?<\/p>|<div class="(?:attachments|ai_summary)"[\s\S]*?<\/div>/g, '') ?? null;
  return typeof html === 'string' && html ? html : null;
}

/** deadline — 우리 마감 칸의 날짜. 그날이 아닌 제출일(과제·최종 산출물)은 일정에 남긴다 */
export function bodyLines(url: string, name: string, raw: string, deadline: string | null = null): string[] | null {
  const html = bodyHtml(url, raw);
  if (!html) return null;
  const title = norm(name);
  const all = linesOf(html).filter((l) => l.text || l.lost);
  const korean = all.map((l) => l.text).join('').match(/[가-힣]/g)?.length ?? 0;
  const seen = new Set<string>();
  const secs: Section[] = [{ head: null, items: [] }];
  let skip = 0; // 접수 기간·문의 절에서 건너뛸 남은 줄 — 다음 이름표를 못 알아봐도 뒤 글까지 잃지 않게 네 줄만
  const marks = headsOf(all);
  let under = '';
  for (const [i, raw] of all.entries()) {
    const { text } = raw;
    let sec = secs.at(-1)!;
    const h = marks[i];
    // 이름표가 연달아 오면 뒤의 것이 원문 표시로만 알아본 이름표일 때 앞 이름표의 첫 내용으로 둔다(「시상 내역」 → 「대상」)
    if (h && !(h.soft && !skip && sec.head && !sec.items.length)) {
      under = h.text;
      skip = SKIP_HEAD.test(h.text.replace(/\s/g, '')) ? 4 : 0;
      secs.push(skip || PORTAL.test(h.text) || BUTTON.test(h.text) || HARD.test(h.text) || findForbidden(h.text).length ? { head: null, items: [], stray: true } : { head: h.text, items: [] });
      continue;
    }
    if (skip) { // 접수 기간 칸은 싣지 않되, 접수 뒤에 내야 하는 날은 그 줄만 남긴다
      skip--;
      const late = judge(text, '일정', korean > 40, deadline);
      if (late.line && lateSubmit(late.line, deadline)) secs.push({ head: under, items: [late] }, { head: null, items: [], stray: true });
      continue;
    }
    if (/^AI\s*(?:해시태그|\d+줄)|^해시태그/.test(text)) { secs.push({ head: null, items: [], stray: true }); continue; }
    sec = secs.at(-1)!;
    const got: Item = raw.lost ? { lost: true } : judge(text, sec.head, korean > 40, deadline);
    got.run = raw.row || raw.lost || got.num || /^[-–•·*○◦ㅇ]/.test(text);
    if (got.line !== undefined && !raw.row) {
      const key = norm(got.line);
      if (key === title || (!sec.head && (got.line.length < 14 && !/[:：]/.test(got.line) || seen.has(key) || title.includes(key)))) got.line = undefined; // 제목 되풀이 · 이름표 없는 짧은 줄 · 같은 줄은 정보가 없다
      else seen.add(key);
    }
    sec.items.push(got);
  }
  const out: string[] = [];
  let n = 0;
  for (const sec of secs) {
    if (sec.stray && out.some((l) => l.startsWith(HEAD_MARK))) continue; // 이름표를 잃은 글이 앞 이름표의 답으로 읽히지 않게
    const kept = whole(sec);
    if (!kept.length) { // 다른 줄을 못 옮겨 묶음을 빼도 뒤에 내야 하는 날은 남긴다
      const late = sec.head ? sec.items.filter((x) => x.late) : [];
      if (late.length) out.push(HEAD_MARK + sec.head, ...late.map((x) => x.line!.replace(NUM, '')));
      continue;
    }
    const size = (sec.head?.length ?? 0) + sizeOf(kept);
    if (sec.head) {
      if (!n && size > SECTION_MAX) { // 글 전체가 긴 묶음 하나뿐이면 이어진 글의 앞 문단만(목록은 가운데서 끊지 않는다)
        const lead: Item[] = [];
        for (const x of kept) { if (x.run || /[:：]$/.test(x.line!) || sizeOf(lead) + x.line!.length > BODY_MAX) break; lead.push(x); }
        if (lead.length) { out.push(HEAD_MARK + sec.head, ...lead.map((x) => x.line!)); n += sizeOf(lead); }
        continue;
      }
      if (n + size > BODY_MAX && !(n <= 650 && n + size <= SECTION_MAX) && !(n <= BODY_MAX && size <= (/제출|자격|유의|주의/.test(sec.head) ? 280 : 160))) {
        const late = kept.filter((x) => x.late); // 묶음이 길어 못 실어도 뒤에 내야 하는 날은 남긴다
        if (late.length) out.push(HEAD_MARK + sec.head, ...late.map((x) => x.line!.replace(NUM, '')));
        continue;
      } // 가운데서 끊지 않는다 — 넘치는 묶음은 빼고 뒤의 짧은 묶음을 싣는다
      out.push(HEAD_MARK + sec.head, ...kept.map((x) => x.line!));
      n += size;
      continue;
    }
    for (const block of blocksOf(kept)) {
      const b = sizeOf(block);
      if (n + b > BODY_MAX && !(block.length > 1 && n <= 650 && n + b <= SECTION_MAX)) { // 줄바꿈으로 나뉜 문장의 앞 토막만 남으면 던다
        while (out.length && !out.at(-1)!.startsWith(HEAD_MARK) && /[가-힣](?:는|은|을|를|의|에|와|과|및|도록|하여|으로|시점에)$|[,，:：]$/.test(out.at(-1)!)) n -= out.pop()!.length;
        break;
      }
      out.push(...block.map((x) => x.line!));
      n += b;
    }
  }
  const heads = out.filter((l) => l.startsWith(HEAD_MARK));
  if (heads.length && out[0] === heads[0] && heads.every((h) => /발표|일정|유의|주의|참고|문의|준비물/.test(h))) return null; // 발표 날짜만으로는 무슨 공고인지 답이 안 된다
  return n >= BODY_MIN ? out : null;
}

const WHO_LABEL = '(?:참가|참여|지원|신청|응모|모집|공모|출품|접수|응시|입주|선발|교육)?\\s*(?:자격|대상)(?:자|\\s*요건|\\s*조건)?';
const WHO_LINE = new RegExp(`^[^\\p{L}\\p{N}]*(?:\\d{1,2}[.)]\\s*)?${WHO_LABEL}\\s*[:：]\\s*(\\S.*)`, 'u');
const WHO_TITLE = /자격|대상|eligib|who can/i, NOT_WHO = /시상|수상|제외|유의|주의|우대|대상작|작품|혜택|심사|지원\s*내용/;
/** 「모집대상: …」 한 줄 다음에 오는 다른 칸 — 자격에 딸려 오지 않게 끊는다(§117) */
const NOT_WHO_NEXT = /^[^\p{L}\p{N}]*(?:(?:모집|선발)\s*(?:인원|절차|기간|방법)|활동\s*(?:기간|시간|사간|장소|일정|빈도|혜택|내용)|신청\s*방법|봉사\s*시간|인터뷰|참가비|집결|주관|주최|혜택)\s*(?:예정일)?\s*[:：]/u;
/**
 * 원문이 말하는 자격 — 공고 내용으로 싣지 못한 묶음(주소가 섞임 등)과 「모집대상: …」 한 줄까지 본다. 판정에만 쓰고 이름표는 뗀다.
 * AC-66-20(12/23 채점: 「만 19~34세」가 화면 어디에도 없이 「누구나」로 나오던 공고)
 */
export function whoSaid(url: string, raw: string): string[] {
  const html = bodyHtml(url, raw);
  if (!html) return [];
  const all = linesOf(html).filter((l) => l.text || l.lost), marks = headsOf(all);
  for (let i = 0; i < all.length; i++) {
    const inline = WHO_LINE.exec(all[i].text);
    const out: string[] = [];
    if (inline && !(/^[^\p{L}]*대상\s*[:：]/u.test(all[i].text) && /\d\s*(?:만\s*)?(?:원|명|팀|점|건)|상장|상품/.test(inline[1]!)) && !NOT_WHO.test(all[i].text.split(/[:：]/)[0]!)) out.push(inline[1]!);
    else if (!(marks[i] && WHO_TITLE.test(marks[i]!.text) && !NOT_WHO.test(marks[i]!.text))) continue;
    for (let k = i + 1; k < all.length && out.length < 8; k++) {
      if (marks[k] || (inline && !/^(?:[-–·•*※]|\S.{0,14}[:：].*\d\s*세)/.test(all[k].text)) || WHO_LINE.test(all[k].text) || (inline && NOT_WHO_NEXT.test(all[k].text))) break;
      if (all[k].text) out.push(all[k].text.replace(BULLET, '').trim());
    }
    const clean = out.map(stripAddress).filter((l) => l && !HARD.test(l) && !ASIDE.test(l) && !/^접수\s*(?:시작|마감|기간)/.test(l) && !PORTAL.test(l) && !findForbidden(l).length);
    if (clean.length) return clean;
  }
  // 자격 이름표 없이 부문마다 누구인지 적은 글 — 「전문가 부문 : 대학 교원」「학생 부문 : 재학생」
  const parts = all.map((l) => l.text.replace(BULLET, '').trim()).filter((l) => /^(?:전문가|학생|대학생|청소년|교사|기업)\s*부문\s*[:：]\s*[^\d]/.test(l) && /재학|교원|교수|연구|학생|이상|이하|재직|종사/.test(l) && !findForbidden(l).length);
  return new Set(parts).size > 1 ? [...new Set(parts)] : [];
}
/** 원문의 글 줄 전부 — 옮기지 않은 줄까지 본다(빠진 것을 셀 때) */
export const rawLines = (url: string, raw: string): string[] => { const h = bodyHtml(url, raw); return h ? linesOf(h).map((l) => l.text.replace(BULLET, '').trim()).filter(Boolean) : []; };
/** 자격 칸 밖에서 사람을 가리는 줄(「기성 작가는 응모할 수 없음」「만 19세 이상」) — 있으면 「누구나」라 하지 않는다(§67) */
const NARROW_LINE = /등단|기성\s*(?:작가|문인)|\d\s*세\s*(?:이상|이하|미만|부터|[~∼–-])|(?:거주자|재학생|재직자|회원|구매자|고객)(?:만|에\s*한|로\s*한정|에게만)|미성년자[^.\n]{0,14}(?:불가|제외|동의)|(?:참가|참여|응모|지원|신청)\s*(?:대상|자격)[^.\n]{0,6}(?:제외|제한)(?!\s*없)/;
export const narrowLine = (url: string, raw: string): string | null => rawLines(url, raw).find((l) => l.length <= 300 && NARROW_LINE.test(l) && !PORTAL.test(l) && !HARD.test(l)) ?? null;
/** 영어 원문이 낼 수 있는 사람을 좁히는 말. only: 특정 학교·전공·나이만 · student: 학생 대회 — 한국어 안내가 넘겨짚지 않게 */
const EN_ONLY = /\bexclusive(?:ly)?\b[^.\n]{0,60}\b(?:for|to|students?)\b|\b(?:open|restricted|limited)\s+(?:only|exclusively)\s+(?:to|for)\b|\b(?:restricted|limited) to\b[^.\n]{0,40}\bstudents?\b|\bonly\b[^.\n]{0,50}\b(?:students?|undergraduates?|postgraduates?|participants? (?:from|of)|eligible|enrolled)\b|\b(?:students?|undergraduates?|postgraduates?)\b[^.\n]{0,40}\bonly\b|\b\d{2}\s*(?:years?|yrs?)\b[^.\n]{0,14}\b(?:old|age|above|older)|\bage(?:d|s)?\b[^.\n]{0,24}\b\d{2}\b|\b(?:must|should|need to) be\b[^.\n]{0,40}\b(?:enrolled|residents?|citizens?)\b/i;
const EN_STUDENT = /\b(?:enrolled|pursuing)\b|\b(?:recent|current)\s+(?:graduates?|students?)\b|\b(?:college|university|undergraduate|engineering|management|school)\s+students?\b|\bstudents? (?:of|from|across|at)\b|\bopen to\b[^.\n]{0,40}\bstudents?\b/i;
/** 「Only shortlisted teams will be eligible」는 다음 단계 이야기지 낼 수 있는 사람이 아니다 */
const NEXT_STAGE = /short-?list|qualif|selected|finalists?|winners?|\btop\s+\d/i;
const isOnly = (l: string): boolean => l.split(/(?<=[.!?])\s+/).some((s) => EN_ONLY.test(s) && !NEXT_STAGE.test(s));
/** 영어 줄이 낼 수 있는 사람을 말하는지 */
export const EN_AUDIENCE = /\b(?:students?|under-?graduates?|post-?graduates?|graduates?|professionals?|freshers?|anyone|everyone|open to(?!\s*(?:teams?|individuals? or|solo|duo|[:：]|$))|enrolled|aged?|\d{2}\s*years?|B\.?\s?Tech|MBA)\b/i;
/** 영어 원문의 자격 문장 — 이름표 아래 줄(who)에 사람이 없으면 글 가운데 「Open to all college students」를 찾는다. 사람을 말하는 줄이 먼저. 없으면 빈 목록 */
export function englishWho(url: string, raw: string, who: readonly string[]): string[] {
  const html = bodyHtml(url, raw);
  if (!html) return [];
  const says = (s: string) => (EN_ONLY.test(s) || /\bopen (?:to|for)\b/i.test(s) || /\b(?:who can|eligible)\b/i.test(s)) && EN_AUDIENCE.test(s) && !NEXT_STAGE.test(s) && !/\b(?:prizes?|certificates?|cash|judg|mentor)/i.test(s);
  const found = linesOf(html).map((l) => l.text.replace(BULLET, '').trim()).flatMap((l) => (l.length > 160 ? l.split(/(?<=[.!?])\s+/) : [l])).filter((s) => says(s) && s.length <= 300 && !HARD.test(s) && !findForbidden(s).length);
  const named = who.filter((l) => EN_AUDIENCE.test(l) && !NEXT_STAGE.test(l));
  if (!named.length) return [...new Set(found)].slice(0, 2);
  const narrower = named.some((l) => EN_ONLY.test(l)) ? [] : found.filter((s) => EN_ONLY.test(s) && !who.some((w) => w.includes(s))).slice(0, 1); // 이름표 밖에서 더 좁힌 한 줄
  const all = [...who, ...narrower];
  return all.join(' ').length <= 280 ? all : [...named, ...narrower, ...who.filter((l) => !named.includes(l))]; // 길면 사람을 말하는 줄이 먼저
}
export function englishLimit(url: string, raw: string): 'only' | 'student' | null {
  const html = bodyHtml(url, raw);
  if (!html) return null;
  const ls = linesOf(html).map((l) => l.text);
  return ls.some(isOnly) ? 'only' : ls.some((l) => EN_STUDENT.test(l)) ? 'student' : null;
}

/** line: 옮길 줄 · lost: 답인데 못 옮김(묶음이 성하지 않다) · 둘 다 없으면 답이 아니라 뺀 줄 */
type Item = { line?: string; lost?: boolean; num?: boolean; address?: boolean; run?: boolean; late?: boolean };
type Section = { head: string | null; items: Item[]; stray?: boolean };
const sizeOf = (xs: readonly Item[]): number => xs.reduce((n, x) => n + (x.late ? 0 : x.line!.length), 0); // 뒤에 내야 하는 날은 길이 한도에서 빼서 다른 묶음을 밀어내지 않는다
/** 이어진 목록·표는 한 덩어리 — 길이가 넘쳐도 가운데서 끊지 않는다 */
function blocksOf(xs: readonly Item[]): Item[][] {
  const out: Item[][] = [];
  for (const [i, x] of xs.entries()) if (i && x.run && (xs[i - 1].run || /[:：]$/.test(xs[i - 1].line!))) out.at(-1)!.push(x); else out.push([x]);
  return out;
}
const NUM = /^(?:\(?\d{1,2}[.)](?!\d)|[①-⑳])\s*/;
const AWARD = /^(?:대상|최우수|우수|장려|특별|금상|은상|동상|입선|가작|\S{1,8}상(?:\s|$|\()|\d+\s*(?:등|위|st|nd|rd|th))/;
const METHOD = /(?:접수|신청|지원|응모|참가|참여|제출)\s*(?:방법|방식|절차)/;
/** 어떻게 내는지 — 「메일 제목」은 내는 길이 아니다 */
const ROUTE = /메일(?!\s*제목)|온라인|홈페이지|누리집|웹사이트|우편|방문|폼|팩스|플랫폼|e-?mail|online/i;
/** 자격의 한 줄이지 새 이름표가 아닌 굵은 줄 */
const ANSWER = /(?:전 분야|누구나|가능|이상|이하|이내|한함|무관|불가|제외|필수)$/;

/** 줄마다 이름표인지 — soft: 낱말이 아니라 원문의 표시(h·굵게·■·끝의 「:」)로 알아봄 */
function headsOf(all: readonly Raw[]): ({ text: string; soft: boolean } | null)[] {
  const glyph = (t: string) => /^[■●◆▣◈❍❏❖□◎▶]/u.exec(t)?.[0];
  const known = all.map((l) => (l.row || l.lost ? null : headOf(l.text)));
  const tops = new Set(['■', ...all.flatMap((l, i) => (known[i] && glyph(l.text)) || [])]); // 아는 이름표에 붙은 기호 = 이 글의 제목 기호
  const boldDoc = all.filter((l) => l.mark === 1).length > all.length * 0.5;
  const soft = all.map(({ text, mark, li, row, lost }, i) => {
    if (row || lost) return null;
    const bare = text.replace(BULLET, '').trim(), t = cleanHead(bare);
    if (!t || t.length > 44 || /[.!。]$|[다요]$/.test(t) || /\S\s*[:：]\s*\S/.test(t) || /(?:참고|참조)$/.test(t) || AWARD.test(t) || (mark !== 2 && ANSWER.test(t)) || !/\p{L}/u.test(t)) return null;
    if (mark === 2) return t;
    if (NUM.test(bare) && [all[i - 1], all[i + 1]].some((x) => x && NUM.test(x.text.replace(BULLET, '').trim()))) return null; // 번호 목록 가운데 굵은 한 줄
    if (mark === 1 && li && !/[:：]$/.test(bare) && (all[i - 1]?.li || all[i + 1]?.li)) return null; // 목록 칸 가운데 굵은 한 줄
    const byGlyph = tops.has(glyph(text) ?? '') && t.length <= 24 && !/\d/.test(t);
    const byColon = /[:：]$/.test(bare) && !/^[-–·•*○]/.test(text);
    return byGlyph || byColon || (mark === 1 && !boldDoc && !/\d/.test(t)) ? t : null;
  });
  const no = (i: number) => Number(/^\(?(\d{1,2})[.)](?!\d)/.exec(all[i].text.replace(BULLET, '').trim())?.[1] ?? 0);
  return all.map((l, i) => {
    if (known[i] && l.mark !== 2 && no(i) > 1 && /부문$/.test(known[i]!)) { // 「1. 아동 부문 … 2. 성인 부문」 — 앞 번호가 내용 줄이었으면 이 번호도 같은 목록의 줄이다
      let k = i - 1;
      while (k >= 0 && no(k) !== no(i) - 1 && !(known[k] && !no(k))) k--;
      if (k >= 0 && no(k) === no(i) - 1 && !known[k] && !soft[k]) return null;
    }
    if (known[i]) return { text: known[i]!, soft: false };
    if (!soft[i]) return null;
    return l.mark === 2 || (i + 1 < all.length && !known[i + 1] && !soft[i + 1]) ? { text: soft[i]!, soft: l.mark !== 2 } : null; // 바로 뒤가 또 이름표면 내용 줄이다
  });
}

/** 접수와 다른 날에 내야 하는 것 — 「과제 제출: 1.11~1.15」「최종 산출물 제출 마감 2.14」 */
const LATER = /(?:과제|산출물|결과물|완성작|완성본|본선|최종|2차|3차|발표\s*자료|보고서|작품)[^:：]{0,14}제출/;
/** 분량·횟수 조건 — 마감 날짜가 섞였어도 빼면 필수 조건이 사라진다(12/23 채점: 「25화 이상 또는 10만 자 이상」) */
const AMOUNT = /\d\s*(?:만\s*)?(?:화|자|편|회|매|쪽|장|분|초|곡|페이지|건)\s*(?:이상|이하|이내|내외)/;
const onDay = (l: string, ymd: string | null): boolean => !!ymd && [...l.matchAll(DATES)].some((m) => +m[2] === +ymd.slice(5, 7) && +m[4] === +ymd.slice(8, 10));
/** 접수 마감보다 뒤에 내야 하는 날 — 「서면제출: ~ 2027.1.22.」「논문 제출 기한 : 4월 30일」. 이름이 무엇이든 놓치면 탈락이다(12/23 채점: 6쪽) */
const lateSubmit = (l: string, ymd: string | null): boolean => !!ymd && /제출[^:：]{0,12}[:：]/.test(l) && [...l.matchAll(DATES)].some((m) => {
  const y = m[1]?.replace(/\D/g, '');
  return !!y && +m[2] >= 1 && +m[2] <= 12 && +m[4] >= 1 && +m[4] <= 31 && `${y.length === 4 ? y : `20${y}`}-${m[2].padStart(2, '0')}-${m[4].padStart(2, '0')}` > ymd;
});
/** 과제에 따라 마감이 둘 — 「…까지, ○○ 과제의 경우 …까지」. 마감 칸은 이른 날 하나라 늦은 날은 이 줄이 말한다 */
const TWO_DUE = /까지[^\n]*경우[^\n]*까지/;
/** 이름이 특별한 일정(「오디션 일정」)은 날짜 줄이 이름 없이도 답이다. 「모집 일정」 같은 두루 쓰는 이름은 아니다 */
const PLAIN_PLAN = /^(?:공모|모집|접수|진행|추진|주요|전체|대회|사업|심사|세부|향후|선발|신청|지원|응모)?(?:일정|및|·|\/)*(?:안내)?$/;
function judge(l: string, head: string | null, koreanDoc: boolean, deadline: string | null): Item {
  const bare = l.replace(BULLET, '').replace(/\s*\*{2,}$|(?<!※.*)\s*※$|(?<![원\d)])\*$/, '').replace(/\s*\(?\s*바로\s*가기\s*\)?$/, '').trim();
  const num = NUM.test(bare);
  const none: Item = { num }, lost: Item = { num, lost: true };
  if (head && /\d\s*(?:만\s*)?(?:원|엔|달러)/.test(bare) && !/계좌/.test(bare) && hasDate(bare) && DATED_ENTRY.test(bare)) return lost; // 「얼리버드 접수: 12월 31일까지 / 200,000원」 — 날짜는 못 싣는데 값은 답이다
  if (head && /제출|서류|자료/.test(head) && /^(?:\d{1,2}[.)]\s*)?(?:연락처|전화번호|이메일)$/.test(bare)) return { line: bare, num }; // 낼 것의 하나다
  if ((lateSubmit(bare, deadline) || (TWO_DUE.test(bare) && hasDate(bare))) && !HARD.test(bare) && !PORTAL.test(l) && bare.length <= LINE_MAX && !findForbidden(bare).length) return { line: bare, num, late: true };
  if (HOTLINE.test(l)) return head && /필수|포함|기재/.test(l) ? lost : none;
  if (PORTAL.test(l) || BUTTON.test(bare) || FILLER.test(l) || ASIDE.test(l)) return none;
  if (FILE.test(l) && (!head || !/\s/.test(bare))) return none;
  if (koreanDoc && bare.length > (head ? 80 : 24) && !/[가-힣]/.test(bare)) return HARD.test(bare) ? { num, address: true } : head && num ? lost : none; // 한국어 공고 뒤에 덧붙은 영어 되풀이
  const cut = stripAddress(bare);
  if (/바로\s*가기\s*\)?$/.test(l) && /(?:^|[:：])$/.test(bare) || cut !== bare && (!/\p{L}/u.test(cut) || /[:：→>]$/.test(cut)) || new RegExp(`^${URLISH}$`, 'i').test(bare)) return { num, address: true };
  if (cut !== bare && /^\W*(?:이?메일|홈페이지|누리집|링크|인스타그램|블로그|유튜브|주소)\W*$/.test(cut)) return { num, address: true }; // 주소를 떼니 이름만 남음
  if (HARD.test(cut)) return lost;
  if (!head && dateLine(cut)) return none;
  if (!head && SOFT.test(cut)) return num || COND.test(cut) ? lost : none;
  if (head && hasDate(cut) && !/^(?:공연|연습|전시|교육|행사|활동|운영)/.test(head)) {
    const plan = /일정/.test(head);
    const stays = AMOUNT.test(cut) || (plan && LATER.test(cut) && !onDay(cut, deadline))
      || (plan && !PLAIN_PLAN.test(head.replace(/\s|\([^()]*\)/g, '')) && /^[^\p{L}]*\d[^~]*$/u.test(cut) && !/접수|신청|모집|까지|마감/.test(cut));
    if (stays) return cut.length > LINE_MAX || findForbidden(cut).length ? lost : { line: cut, num };
    if (/접수|신청|모집|등록|응모|제출|마감/.test(cut) && /까지|마감|~|기간|기한/.test(cut) || /^[^\p{L}]*~|(?<!:\d{2}\s*)~\s*$/u.test(cut)) return plan || /^[^:：]{1,16}[:：]/.test(cut) ? none : lost; // 마감은 우리 마감 칸 하나만 말한다
    if (plan && !/[:：]/.test(cut) && !/\p{L}{2}/u.test(cut.replace(/오전|오후|요일|까지|부터|예정/g, ''))) return none; // 무엇의 날짜인지 이름이 없다
  }
  if (!/\p{L}/u.test(cut) && !(head && /\d/.test(cut))) return none;
  const line = fit(cut, LINE_MAX);
  return !line || findForbidden(line).length ? lost : { line, num };
}

/** 다른 문서를 보라는 말뿐인 줄 — 묶음에 이것만 있으면 답이 아니다(§115) */
const REFER = /^(?:[^\p{L}\p{N}]|기타|상세|세부|자세한|자격|요건|내용|사항|제출|서류|각|지원사업|모집|첨부된?|붙임|파일|문서|공고문?|에서|[은는을를의내]|통해|확인|참고|참조|바랍니다|부탁드립니다|및|관련)+$/u;
/** 한 묶음에서 실을 줄 — 답을 하나라도 못 옮겼으면 묶음째 뺀다(남은 줄이 전부처럼 읽힌다). 이름표가 없으면 이어진 목록·표가 한 묶음이다 */
function whole({ head, items: all }: Section): Item[] {
  if (head && all.some((x) => x.lost)) return [];
  const items = head ? all : all.map((x) => ({ ...x }));
  if (!head) for (let i = 0; i < items.length; i++) {
    let to = i;
    while (to < items.length && items[to].run) to++;
    if (items.slice(i, to).some((x) => x.lost)) for (const x of items.slice(i, to)) x.line = undefined;
    i = Math.max(i, to);
  }
  if (head && /SNS\s*채널$/i.test(head) && !items.some((x) => x.line && (/[:：]/.test(x.line) || x.line.length > 60))) return [];
  if (head && (/(?:SNS|채널)\s*(?:안내)?$/i.test(head) || (/홈페이지|누리집|링크/.test(head) && items.some((x) => x.address))) && !items.some((x) => x.line && (x.line.length > 24 || /\d/.test(x.line)))) return []; // 주소를 빼면 채널 이름만 되풀이된다
  const first = items.findIndex((x) => x.line !== undefined);
  if (head && first > 0 && !/일정|dates|timeline/i.test(head) && !/^[^:：]{1,20}\s?[:：]/.test(items[first].line!)) return []; // 첫 답을 뺐으면 다음 줄이 그 답으로 읽힌다
  const renum = items.some((x) => x.num && x.line === undefined); // 일부러 뺀 줄 때문에 번호가 건너뛴다
  const kept = items.filter((x, i) => x.line !== undefined && !(/[:：]$/.test(x.line) && items[i + 1]?.line === undefined))
    .map((x) => (renum ? { ...x, line: x.line!.replace(NUM, '') } : x));
  while (kept.length && /[:：]$/.test(kept.at(-1)!.line!)) kept.pop();
  if (head && kept.every((x) => REFER.test(x.line!))) return [];
  if (head && METHOD.test(head) && items.some((x) => x.address) && !kept.some((x) => ROUTE.test(x.line!) && !/불가|않/.test(x.line!))) return []; // 「방문접수 불가」·「메일 제목」만 남기지 않는다
  return kept;
}
