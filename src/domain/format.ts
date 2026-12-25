const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const at = (d: string) => new Date(`${d}T12:00:00Z`);

export function dDay(deadline: string, today: string): number {
  return Math.round((at(deadline).getTime() - at(today).getTime()) / 86_400_000);
}

export function dDayLabel(deadline: string | null, today: string): string {
  if (!deadline) return '상시';
  const n = dDay(deadline, today);
  if (n < 0) return '마감';
  return n === 0 ? 'D-day' : `D-${n}`;
}

/** today를 주면 오늘과 해가 다른 날짜에 연도를 붙인다(「9월 30일」이 지난 날로 읽히지 않게, 웹 11회차 r1) */
export function formatDate(date: string, today?: string): string {
  const d = at(date);
  const year = today && today.slice(0, 4) !== date.slice(0, 4) ? `${d.getUTCFullYear()}년 ` : '';
  return `${year}${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${DOW[d.getUTCDay()]})`;
}

/** 화면에 그릴 때만 — 「1월 24일(일)」이 두 줄로 갈라지지 않게 묶는다(SPEC §71 AC-71-7). 복사하는 글과 검색에 내는 글에는 쓰지 않는다 */
export const keepDate = (text: string): string => text.replace(/(\d월) (\d+일)(\()?/g, (_, m, d, p) => `${m}\u00a0${d}${p ? '\u2060(' : ''}`);

/** 한 줄에 두는 덩어리 — 묶어 둔 날짜(시각까지), 「3일(일)」, 시각과 비율, 쉼표 든 수. 뒤에 붙은 한글(까지·원)도 함께.
 *  사파리 26.4는 한글 줄에서 위의 붙임 글자를 무시하므로 화면에서는 Keep.astro가 줄바꿈 금지로 감싼다(SPEC §79). 새 엔진의 줄 모양은 그대로다 */
const WD = '\\([일월화수목금토]\\)';
/** 12/24 r1 작은 것 3 — 본문 날짜 세 꼴도 한 덩어리: 요일 없는 「1월 10일」, 「2027. 2. 28.」, 띄어 쓴 「1월 30일 (토)」 */
export const LUMP_SOURCE = `(?<![\\d:.,/])(?:(?:\\d{1,2}월[ \\u00a0]?\\d{1,2}일(?:[ \\u00a0]?\\u2060?${WD})?|\\d{1,2}일\\u2060?${WD}|\\d{4}\\.[ \\u00a0]?\\d{1,2}\\.[ \\u00a0]?\\d{1,2}\\.?(?:[ \\u00a0]?${WD})?)(?:\\u00a0\\d{1,2}:\\d{2})?|\\d{1,2}:\\d{1,2}(?::\\d{2})?|[₹$€£¥₩]?\\d{1,3}(?:,\\d{2,3})+)(?![\\d:])[가-힣]{0,4}`;
/** 12/25 검수 작은 것 — 괄호가 낱말 속에 든 꼴(대학(원)생, 우수기업(인), (예비)마을기업). 앞뒤 낱말은 6자까지만 묶어 폭 320에서 넘치지 않게 한다 */
const WORD_PAREN = '(?<![가-힣(])(?:[가-힣]{1,6}\\([가-힣]{1,2}\\)[가-힣]{0,6}|\\([가-힣]{1,3}\\)[가-힣]{1,6})(?![가-힣(])';
/** 12/26 — 사파리 26.4는 한글 줄에서 여는 괄호 바로 뒤에서 줄을 바꾼다(국제수산박람회( ⏎ 보스턴…). 여는 괄호를 다음 한 글자와 묶는다.
 *  이 덩어리는 칸(inline-block)이 아니라 글 그대로(inline) 감싸야 크롬의 줄 모양이 안 바뀐다 — 칸 양옆은 크롬에서 줄바꿈 자리가 된다 */
const OPEN = '(?:[(\\[【「『〈《][ \\u00a0]*)+';   // 「((태」·「(〈개」처럼 겹친 여는 괄호도 함께
/** 괄호 뒤가 날짜·수 덩어리면 괄호까지 그 덩어리로(「14시간(144,480원)」), 아니면 다음 한 글자만 글로 묶는다 */
/** 12/26 디자이너 — 원문 괄호 안쪽 띄어쓰기( 낱말 … 낱말 )에서 닫는 괄호 앞 띄어쓰기도 줄바꿈 자리가 아니다. 끝 낱말·띄어쓰기·닫는 괄호를 한 덩어리로.
 *  낱말은 띄어쓰기나 여는 괄호 바로 뒤에서 시작할 때만(16자까지) — 긴 영어 낱말을 태그로 가르지 않게. 덩어리(날짜·수·( 원 ))가 닫는 괄호 바로 앞이면 그 덩어리에 붙인다 */
const CLOSE_TAIL = '(?:[ \\u00a0]+[)\\]】」』〉》]+)?';
const CLOSE_PAREN = '(?<![^\\s(\\[【「『〈《])[^\\s()\\[\\]【】「」『』〈〉《》]{1,16}[ \\u00a0]+[)\\]】」』〉》]+';
const WORD_CLOSE = '[^\\s()\\[\\]【】「」『』〈〉《》]{1,16}[ \\u00a0]+[)\\]】」』〉》]+';   // 「( 모집대상 )」처럼 한 낱말 괄호는 통째로
const OPEN_PAREN = `${OPEN}(?:${WORD_CLOSE}|${LUMP_SOURCE}|${WORD_PAREN.replace('(?<![가-힣(])', '')}|[A-Za-z0-9]{2,12}(?![A-Za-z0-9])|[^\\s(\\[【「『〈《)\\]】」』〉》])${CLOSE_TAIL}`;
const LUMP = new RegExp(`(?:${LUMP_SOURCE})${CLOSE_TAIL}|(?:${WORD_PAREN})${CLOSE_TAIL}|${OPEN_PAREN}|${CLOSE_PAREN}`, 'g');
const OPEN_ONLY = new RegExp(`^(?:${OPEN}(?:${WORD_CLOSE}|[A-Za-z0-9]{2,12}${CLOSE_TAIL}|[^\\s]${CLOSE_TAIL})|${CLOSE_PAREN})$`);   // 영어 낱말은 통째로(「(NGO」 — 낱말을 태그로 가르지 않게). 닫는 괄호 덩어리도 글(inline)로
/** 목록 줄의 부문 마감 글을 이름과 날짜로 가른다(「제출 2027년 」 + 「2월 24일(수) 18:00」). 날이 지나면 dayScript가 같은 자리에서 다시 가르므로
 *  날짜 쪽을 줄바꿈 금지 칸 하나로 두면 스크립트를 늘리지 않고도 묶음이 남는다(12/24 r1 작은 것 1). 날짜가 없으면 null */
export function whenParts(text: string): [string, string] | null {
  const i = text.search(/\d+월[ \u00a0]\d+일/);
  return i < 0 ? null : [text.slice(0, i), text.slice(i)];
}

/** inline=true면 여는 괄호 묶음 — 화면에서는 <wbr><nobr>(괄호 앞은 줄바꿈 자리, 괄호와 다음 글자는 줄바꿈 금지 글, 칸 아님) */
/** 12/26 — 띄어쓰기 없는 긴 괄호 속 ㆍ 목록(「(제조업ㆍ지식산업ㆍ정보통신산업)」)은 두 엔진 모두 ㆍ에서 줄을 못 바꿔 낱말 가운데를 자른다.
 *  여는 괄호를 묶으면 그 덩어리가 한 글자 길어지므로, 괄호부터 띄어쓰기까지 긴 덩어리 안에서만 ㆍ 뒤를 줄바꿈 자리(brk)로 둔다. 짧은 덩어리는 그대로 */
const DOT_LIST = /[(\[]([^()\[\]\s]{11,})/g;   // 괄호부터 띄어쓰기·괄호 전까지 11자 넘는 덩어리(「(시군구연고산업육성사업ㆍ스마트 기술 컨설팅)」도)
/** 그런 괄호를 닫는 괄호 뒤에 한글이 붙으면(「지재권 등)에」) 닫는 괄호와 그 글자도 묶는다 — ㆍ 자리 때문에 줄이 밀려 「에」만 다음 줄로 가지 않게 */
function dotBreaks(text: string): { brks: Set<number>; closes: Set<number> } {
  const brks = new Set<number>(), closes = new Set<number>();
  for (const m of text.matchAll(DOT_LIST)) {
    if (!m[1]!.includes('ㆍ')) continue;
    for (let i = 0; i < m[1]!.length - 1; i++) if (m[1]![i] === 'ㆍ') brks.add(m.index! + 2 + i);
    const c = text.slice(m.index! + 1).search(/[)\]]/);
    if (c >= 0 && /[가-힣]/.test(text[m.index! + 2 + c] ?? '')) closes.add(m.index! + 1 + c);
  }
  return { brks, closes };
}
/** 괄호 앞 글자가 한글·한자·가나면 크롬은 괄호 앞에서 줄을 바꾼다 — 그때만 사파리에도 그 자리를 준다(<wbr>). 숫자·영어 뒤(C0(70점, 1939(일구삼구))는 크롬도 안 바꾸므로 주지 않는다 */
const CJK_BEFORE = /[가-힣ㄱ-ㅎㅏ-ㅣ\u3040-\u30ff\u4e00-\u9fff]$/;
/** brk=true면 줄을 바꿔도 되는 자리(<wbr>, 글자 없음). inline 덩어리에 brk가 같이 있으면 그 앞에 <wbr> */
export function keepParts(text: string): { text: string; keep: boolean; inline?: true; brk?: true }[] {
  const out: { text: string; keep: boolean; inline?: true; brk?: true }[] = [];
  const { brks, closes } = dotBreaks(text);
  const put = (t: string) => { if (t) out.push({ text: t, keep: false }); };
  const plain = (s: string, from: number) => {   // 덩어리 밖 글을 ㆍ 뒤 자리에서 가르고, 닫는 괄호+한글 한 글자는 묶는다
    let last = 0;
    for (let i = 0; i < s.length; i++) {
      if (i > 0 && brks.has(from + i)) { put(s.slice(last, i)); out.push({ text: '', keep: false, brk: true }); last = i; }
      if (closes.has(from + i) && i + 1 < s.length) { put(s.slice(last, i)); out.push({ text: s.slice(i, i + 2), keep: true, inline: true }); last = i + 2; i++; }
    }
    put(s.slice(last));
  };
  let at = 0;
  for (const m of text.matchAll(LUMP)) {
    if (m.index > at) plain(text.slice(at, m.index), at);
    out.push(OPEN_ONLY.test(m[0]) ? { text: m[0], keep: true, inline: true, ...(CJK_BEFORE.test(text.slice(0, m.index)) ? { brk: true as const } : {}) } : { text: m[0], keep: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) plain(text.slice(at), at);
  return out;
}

export function weekLabel(monday: string): string {
  const s = at(monday);
  const e = new Date(s.getTime() + 6 * 86_400_000);
  return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일 ~ ${e.getUTCMonth() + 1}월 ${e.getUTCDate()}일`;
}
