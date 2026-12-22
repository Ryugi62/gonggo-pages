import { findForbidden } from './privacy.ts';

/**
 * SPEC §66 — 원문에서 공고 내용만 골라 옮긴다(순수 함수). 문장을 만들거나 고치지 않는다.
 * 마감·접수 줄은 싣지 않는다 — 마감은 원문과 대조한 우리 마감 칸 하나만 말한다(§65: 원문 칸의 연도 오기가 실제로 있었다).
 */
export const BODY_MAX = 650;
export const BODY_MIN = 60;
const LINE_MAX = 260;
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

const BULLET = /^(?:[-–•·*◈❍❏❖➤➡▪▫■□◆◇●○▶▷►★☆※☞✔✅❗📌🔹🔸]\s*|\p{Extended_Pictographic}\uFE0F?\s*)+/u;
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
/** 내용 줄 앞에 있으면 함께 옮기는 머리글 — 없으면 「1등: 250만원」이 무엇인지, 「제한 없음」이 무엇에 대한 답인지 모른다 */
const HEAD = /^(?:공모|대회|사업|행사|활동|모집|지원|참가|참여|응모|출품|제작|심사|평가|시상|수상|교육|주요|세부|작품|제출|결과|신청|선발|운영|전시|공연|진행)(?:개요|소개|주제|내용|분야|대상|자격|부문|미션|규격|기준|내역|혜택|특전|인원|항목|배경|목적|요건|조건|형식|방법|일정|발표|프로그램|활동|서류|자료|안내|규모|기간|기한|마감|장소|절차)$|^(?:혜택|상금|장르|주제|시상|원고량|분량|일정|발표|참가비|심사위원|제출물|준비물|유의사항|주의사항|우대사항|참고사항|장소|일시|마감|접수(?:기간|기한|일정|방법|처|마감|안내)?|문의(?:처|사항)?)$/;
/** 덜 알려진 이름표 — 글머리표(-)가 붙었으면 내용 줄로 본다 */
const HEAD_LOOSE = /^[가-힣·및/]{1,10}(?:개요|주제|내용|대상|인원|조건|분야|자격|부문|규격|기준|내역|혜택|특전|요건|형식|방법|일정|발표|사항|안내|규모|기간|기한|마감|서류)$/;
const HEAD_EN = /^(?:eligibility(?: criteria)?|(?:general )?rules(?: (?:and|&) \w+)?|(?:general )?guidelines(?: (?:and|&) \w+)?|(?:rules|guidelines) (?:of|for) the \w+|prizes?|awards?|rewards?|(?:\w+ )?format|(?:judging|evaluation) criteria(?: includes?)?|themes?|tracks?|problem statements?|overview|about(?: the)? [\w ]{3,24}|(?:event|competition) (?:details|structure|overview|description)|team (?:size|composition|formation|structure)|rounds?|structure|(?:important |key )?dates|timeline|how (?:it works|to participate|to take part)|what to submit|submission(?:s| guidelines| requirements)?|perks|benefits|contact(?: us)?|note)$/i;
const SKIP_HEAD = /기간|기한|마감|문의|^접수(?!방법)|dates|timeline|contact/i;
/** 이름표면 화면에 보일 글, 아니면 null. 뒤에 붙은 짧은 괄호(「시상 내역 (총 100만 원)」)는 이름표의 일부다 */
function headOf(line: string): string | null {
  const bare = line.replace(BULLET, '').trim();
  const text = bare.replace(/^[[<【(]\s*([^\]>】)]+?)\s*[\]>】)]\s*[:：]?$/, '$1').replace(/^(?:\d+|[가-하]|[ⅠⅡⅢⅣⅤ])[.)]\s*/, '').replace(/\s*[:：]\s*$/, '');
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
  const all = linesOf(html);
  const korean = all.join('').match(/[가-힣]/g)?.length ?? 0;
  const seen = new Set<string>();
  const out: string[] = [];
  let n = 0;
  let head = ''; // 아직 내용이 안 나온 이름표
  let under = false; // 이름표 아래 — 짧은 답(「제한 없음」)도 뜻이 통한다
  let skip = 0; // 접수 기간·문의 절에서 건너뛸 남은 줄 — 다음 이름표를 못 알아봐도 뒤 글까지 잃지 않게 네 줄만
  for (const l of all) {
    if (!l) continue;
    const h = headOf(l);
    if (h) { skip = SKIP_HEAD.test(h.replace(/\s/g, '')) ? 4 : 0; head = skip || PORTAL.test(h) || findForbidden(h).length ? '' : h; under = !!head; continue; }
    if (skip) { skip--; continue; }
    if (/^AI\s|해시태그/.test(l)) { head = ''; under = false; continue; }
    if (DROP.test(l) || PORTAL.test(l) || FILLER.test(l) || dateLine(l)) continue;
    const bare = l.replace(BULLET, '').trim();
    if (korean > 40 && bare.length > 24 && !/[가-힣]/.test(bare)) continue; // 한국어 공고 뒤에 덧붙은 영어 되풀이
    const line = fit(bare, LINE_MAX);
    const key = norm(line);
    // 제목 되풀이 · 이름표 없는 짧은 줄 · 같은 줄은 정보가 없다
    if (line.length < (under ? 2 : 14) || !/\p{L}/u.test(line) || !key || seen.has(key) || key === title || (!under && title.includes(key)) || findForbidden(line).length) continue;
    if (n + head.length + line.length > BODY_MAX) { // 줄바꿈으로 나뉜 문장의 앞 토막만 남으면 던다
      while (out.length && (out.at(-1)!.startsWith(HEAD_MARK) || /[가-힣](?:는|은|을|를|의|에|와|과|및|도록|하여|으로|시점에)$|[,，]$/.test(out.at(-1)!))) n -= out.pop()!.length;
      break;
    }
    seen.add(key);
    if (head) { out.push(HEAD_MARK + head); n += head.length; head = ''; }
    out.push(line);
    n += line.length;
  }
  return n >= BODY_MIN ? out : null;
}
