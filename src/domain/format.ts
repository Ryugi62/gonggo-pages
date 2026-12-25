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
const LUMP = new RegExp(`${LUMP_SOURCE}|${WORD_PAREN}`, 'g');
/** 목록 줄의 부문 마감 글을 이름과 날짜로 가른다(「제출 2027년 」 + 「2월 24일(수) 18:00」). 날이 지나면 dayScript가 같은 자리에서 다시 가르므로
 *  날짜 쪽을 줄바꿈 금지 칸 하나로 두면 스크립트를 늘리지 않고도 묶음이 남는다(12/24 r1 작은 것 1). 날짜가 없으면 null */
export function whenParts(text: string): [string, string] | null {
  const i = text.search(/\d+월[ \u00a0]\d+일/);
  return i < 0 ? null : [text.slice(0, i), text.slice(i)];
}

export function keepParts(text: string): { text: string; keep: boolean }[] {
  const out: { text: string; keep: boolean }[] = [];
  let at = 0;
  for (const m of text.matchAll(LUMP)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), keep: false });
    out.push({ text: m[0], keep: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), keep: false });
  return out;
}

export function weekLabel(monday: string): string {
  const s = at(monday);
  const e = new Date(s.getTime() + 6 * 86_400_000);
  return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일 ~ ${e.getUTCMonth() + 1}월 ${e.getUTCDate()}일`;
}
