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
export const LUMP_SOURCE = `(?<![\\d:.,/])(?:(?:\\d{1,2}월[ \\u00a0]?\\d{1,2}일(?:[ \\u00a0]?\\u2060?${WD})?|\\d{1,2}일\\u2060?${WD}|\\d{4}\\.[ \\u00a0]?\\d{1,2}\\.[ \\u00a0]?\\d{1,2}\\.?(?:[ \\u00a0]?${WD})?)(?:\\u00a0\\d{1,2}:\\d{2})?|\\d{1,2}:\\d{1,2}(?::\\d{2})?|[₹$€£¥₩]?\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?)(?![\\d:])[가-힣]{0,4}`;
/** 12/25 검수 작은 것 — 괄호가 낱말 속에 든 꼴(대학(원)생, 우수기업(인), (예비)마을기업). 앞뒤 낱말은 6자까지만 묶어 폭 320에서 넘치지 않게 한다 */
const WORD_PAREN = '(?<![가-힣(])(?:[가-힣]{1,6}\\([가-힣]{1,2}\\)[가-힣]{0,6}|\\([가-힣]{1,3}\\)[가-힣]{1,6})(?![가-힣(])';
/** 12/26 — 사파리 26.4는 한글 줄에서 여는 괄호 바로 뒤에서 줄을 바꾼다(국제수산박람회( ⏎ 보스턴…). 여는 괄호를 다음 한 글자와 묶는다.
 *  이 덩어리는 칸(inline-block)이 아니라 글 그대로(inline) 감싸야 크롬의 줄 모양이 안 바뀐다 — 칸 양옆은 크롬에서 줄바꿈 자리가 된다 */
const OPEN = '(?:[(\\[【「『〈《][ \\u00a0]*)+';   // 「((태」·「(〈개」처럼 겹친 여는 괄호도 함께
/** 괄호 뒤가 날짜·수 덩어리면 괄호까지 그 덩어리로(「14시간(144,480원)」), 아니면 다음 한 글자만 글로 묶는다 */
/** 12/26 디자이너 — 원문 괄호 안쪽 띄어쓰기( 낱말 … 낱말 )에서 닫는 괄호 앞 띄어쓰기도 줄바꿈 자리가 아니다. 끝 낱말·띄어쓰기·닫는 괄호를 한 덩어리로.
 *  낱말은 띄어쓰기나 여는 괄호 바로 뒤에서 시작할 때만(16자까지) — 긴 영어 낱말을 태그로 가르지 않게. 덩어리(날짜·수·( 원 ))가 닫는 괄호 바로 앞이면 그 덩어리에 붙인다 */
const CLOSERS = "[)\\]】」』〉》]+['’”]?";
/** 12/26 전체 재기 10쪽 — 띄어쓰기 없이 붙은 닫는 괄호도 사파리 26.4는 덩어리 뒤(21일⏎)), 기호 뒤(100%⏎), 어때?⏎]), 겹친 괄호 사이(턴형)⏎」)에서 가른다.
 *  덩어리 뒤 닫는 괄호는 덩어리에 붙인다. 기호 뒤나 겹친 닫는 괄호(RISKY_END)는 띄어쓰기·여는 괄호부터 그 낱말 통째로 글(inline)로 묶는다 —
 *  묶음이 낱말 가운데서 시작하면 크롬이 그 앞에서 줄을 바꾼다(주세요⏎.), 담다⏎!」). 한글·영어·한자 뒤 홑 닫는 괄호(지원), 溫談))는 사파리도 안 가르니 그대로 */
const CLOSE_TAIL = `(?:[ \\u00a0]*${CLOSERS})?`;
const RISKY_END = `(?:[)\\]】」』〉》]{2,}|(?<=[^가-힣A-Za-z\\u3040-\\u30ff\\u4e00-\\u9fff])[)\\]】」』〉》]+)['’”]?`;
const CLOSE_TIGHT = `(?<![^\\s])[^\\s()\\[\\]【】「」『』〈〉《》]{1,16}${RISKY_END}`;
const CLOSE_PAREN = '(?<![^\\s(\\[【「『〈《])[^\\s()\\[\\]【】「」『』〈〉《》]{1,16}[ \\u00a0]+[)\\]】」』〉》]+';
const WORD_CLOSE = '[^\\s()\\[\\]【】「」『』〈〉《》]{1,16}[ \\u00a0]+[)\\]】」』〉》]+';   // 「( 모집대상 )」처럼 한 낱말 괄호는 통째로
const OPEN_GROUP = `${OPEN}[^\\s()\\[\\]【】「」『』〈〉《》]{1,16}${RISKY_END}`;   // 「(인턴형)」」·「(‘25.12.30.)」 — 괄호 통째로
const CLOSE_TAIL_SP = '(?:[ \\u00a0]+[)\\]】」』〉》]+)?';   // 영어 낱말·한 글자 뒤는 띄어 쓴 닫는 괄호만 — 붙은 「(IIIT),」의 )까지 묶으면 크롬 768에서 줄이 한 낱말 밀린다(12/26)
/** 12/27 — 닫는 괄호나 따옴표 뒤에 붙은 쉼표·마침표(만생종)⏎, · creativity”⏎,)도 사파리 26.4가 가른다. 그 낱말을 띄어쓰기·여는 괄호부터 쉼표까지 통째로 글(inline)로 묶는다(가운데서 시작하면 크롬이 그 앞에서 줄을 바꾼다).
 *  수의 쉼표(「(1),000」)와 영어 낱말 하나짜리 괄호(「(IIIT),」 — 묶으면 크롬 768이 한 낱말 밀림)는 그대로. 날짜·수 덩어리 뒤 쉼표는 withStop이 그 덩어리에 넣는다 */
const STOP_END = `(?:${CLOSERS}|['"’”])[.,](?!\\d)`;
/** 크롬이 이미 줄을 바꾸는 자리(· / ~ - _ 뒤, + 앞)가 낱말 안에 있으면 그 자리 뒤부터만 묶는다(「사이드 프로젝트(웹·앱·⏎자동화),」) — 통째로 묶으면 크롬에서 줄이 하나 는다 */
const WORD16 = '[^\\s()\\[\\]【】「」『』〈〉《》·/~\\-_+]{1,16}?';
const STOP_TIGHT = `(?:(?<![^\\s·/~\\-_])|(?=\\+))\\+?${WORD16}${STOP_END}`;
const STOP_GROUP = `${OPEN}(?!${LUMP_SOURCE})(?![A-Za-z0-9]{1,12}[)\\]])${WORD16}${STOP_END}`;
const OPEN_PAREN = `${OPEN}(?:${WORD_CLOSE}${CLOSE_TAIL}|(?:${LUMP_SOURCE})${CLOSE_TAIL}|(?:${WORD_PAREN.replace('(?<![가-힣(])', '')})${CLOSE_TAIL}|[A-Za-z0-9]{2,12}(?![A-Za-z0-9])${CLOSE_TAIL_SP}|[^\\s(\\[【「『〈《)\\]】」』〉》]${CLOSE_TAIL_SP})`;
const LUMP = new RegExp(`(?:${LUMP_SOURCE})${CLOSE_TAIL}|(?:${WORD_PAREN})${CLOSE_TAIL}|${STOP_GROUP}|${OPEN_GROUP}|${OPEN_PAREN}|${CLOSE_PAREN}|${STOP_TIGHT}|${CLOSE_TIGHT}`, 'gu');   // u: 이모지를 한 글자로(12/26 「(🎬」를 반으로 잘라 깨진 글자가 나오던 것)
const TIGHT_ONLY = new RegExp(`^(?:${STOP_GROUP}|${OPEN_GROUP}|${STOP_TIGHT}|${CLOSE_TIGHT})$`, 'u');   // 붙은 닫는 괄호 묶음도 글(inline)로 — 날짜·시각·수 덩어리(LUMP_ONLY)는 전처럼 칸
const LUMP_ONLY = new RegExp(`^(?:(?:${LUMP_SOURCE})|(?:${WORD_PAREN}))${CLOSE_TAIL}$`, 'u');
const OPEN_ONLY = new RegExp(`^(?:${OPEN}(?:${WORD_CLOSE}|[A-Za-z0-9]{2,12}${CLOSE_TAIL}|[^\\s]${CLOSE_TAIL})|${CLOSE_PAREN})$`, 'u');   // 영어 낱말은 통째로(「(NGO」 — 낱말을 태그로 가르지 않게). 닫는 괄호 덩어리도 글(inline)로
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
/** 12/26 — 띄어쓰기 없이 한 줄(폭 320, 큰 제목 13자 남짓)보다 긴 덩어리(인천광역시서해구시설관리공단)는 두 엔진 모두 낱말 가운데를 자른다(공⏎단).
 *  그 자리 한 줄(room)보다 긴 덩어리만 이름의 이음매를 좁은 화면 전용 줄바꿈 자리(soft, <wbr class="w">, 600px부터 꺼짐)로 준다 — 넓은 화면 줄 모양은 그대로.
 *  ① ㆍ·-·_·& 뒤 ② 두 자 넘는 숫자·영어와 한글 사이 ③ 그래도 10자 넘게 남은 한글 토막만 사전 이음매(광역시·시립 뒤, 센터·협회·공단 앞 등) */
const LONG_UNIT = /[^\s·•,./()\[\]【】「」『』〈〉《》:;!?'"“”‘’~]{13,}/g;
const HEADS = ['특별자치도', '특별자치시', '광역시', '특별시', '시립', '구립', '도립', '사단법인', '재단법인', '사회복지법인', '대한민국', '한국', '국제', '국가'];
const AT_START = new Set(['대한민국', '한국', '국제', '국가']);   // 「한국제약」의 국제처럼 낱말 속에 든 것은 이음매가 아니다 — 토막 첫머리에서만
const TAILS = ['협동조합', '공제조합', '연합회', '협의회', '조직위원회', '위원회', '협회', '진흥회', '진흥원', '진흥센터', '진흥재단', '연구원', '연구소', '기술원', '평가원', '사업단', '지원단',
  '센터', '재단', '공단', '공사', '복지관', '쉼터', '도서관', '교육청', '공모전', '콘테스트', '전시회', '박람회', '영화제', '무용제', '페스티벌', '올림피아드', '기자단',
  '시설', '사업', '지원', '산업', '청소년', '사회복지', '평생교육', '기업', '대학교', '고등학교', '플랫폼', '네트워크', '클러스터', '실증'];
/** 폭 320에서 한 줄에 드는 한글 수(12/26 사파리 26.4·크롬에서 잼): 큰 제목 13.3, 목록 줄 제목·상세 칸 값 14.1, 공고 글·인용 18.6 */
export const ROOM = { title: 13.3, row: 14.1, text: 18.6 } as const;
const wide = (s: string) => [...s].reduce((n, c) => n + (/[가-힣ㄱ-ㅎㆍ\u3040-\u30ff\u4e00-\u9fff]/.test(c) ? 1 : /[A-Z0-9&]/.test(c) ? 0.72 : /[a-z_]/.test(c) ? 0.55 : 0.5), 0);   // 한글 한 자를 1로 잰 실제 폭(Apple SD Gothic Neo, 두 엔진 같음)
function longBreaks(text: string, room: number, hard: Set<number>): Set<number> {
  const out = new Set<number>();
  // 이미 줄을 바꿀 수 있는 자리에서 먼저 가른다 — 괄호 속 ㆍ 뒤(hard), 한글 뒤 & 뒤(센터&반포는 두 엔진 다 & 뒤에서 바꾼다. R&D는 안 바꾼다)
  const natural = new Set([...hard, ...[...text.matchAll(/(?<=[가-힣]&)(?=[가-힣A-Za-z0-9])/g)].map((m) => m.index!)]);
  const units = [...text.matchAll(LONG_UNIT)].flatMap((m) => {
    const at = [m.index!, ...[...natural].filter((i) => i > m.index! && i < m.index! + m[0].length).sort((x, y) => x - y), m.index! + m[0].length];
    return at.slice(0, -1).map((a, k) => ({ u: text.slice(a, at[k + 1]), at0: a }));
  });
  for (const { u, at0 } of units) {
    const cut = new Set<number>();
    if ((u.match(/[가-힣]/g) ?? []).length < 6 || wide(u) <= room) continue;   // 한 줄에 다 드는 덩어리는 그대로 — 통째로 다음 줄로 가는 편이 낫다   // 영어 덩어리(concept-to-venture)는 하이픈에서 이미 줄을 바꾼다 — 한글 이름만
    for (let i = 1; i < u.length; i++) {
      if (/[ㆍ\-_&]/.test(u[i - 1]!) && !/[ㆍ\-_&]/.test(u[i]!)) cut.add(i);
      const a = u.slice(0, i).match(/[0-9A-Za-z]+$/)?.[0], b = u.slice(i).match(/^[0-9A-Za-z]+/)?.[0];
      if ((a && a.length >= 2 && /[가-힣]/.test(u[i]!)) || (b && b.length >= 2 && /[가-힣]/.test(u[i - 1]!))) cut.add(i);
    }
    const edges = [0, ...[...cut].sort((x, y) => x - y), u.length];
    for (let k = 0; k + 1 < edges.length; k++) {
      const from = edges[k]!, piece = u.slice(from, edges[k + 1]);
      if (piece.length < 10) continue;
      for (let i = 0; i < piece.length; i++) {
        for (const h of HEADS) if (piece.startsWith(h, i) && (i === 0 || !AT_START.has(h)) && i + h.length <= piece.length - 2 && /[가-힣]/.test(piece[i + h.length]!) && !(h.endsWith('시') && piece[i + h.length] === '립')) cut.add(from + i + h.length);
        if (i >= 2) for (const t of TAILS) if (piece.startsWith(t, i) && /[가-힣]/.test(piece[i - 1]!)) cut.add(from + i);
      }
    }
    for (const i of cut) if (i > 0 && i < u.length) out.add(at0 + i);
  }
  return out;
}
/** 괄호 앞 글자가 한글·한자·가나면 크롬은 괄호 앞에서 줄을 바꾼다 — 그때만 사파리에도 그 자리를 준다(<wbr>). 숫자·영어 뒤(C0(70점, 1939(일구삼구))는 크롬도 안 바꾸므로 주지 않는다 */
const CJK_BEFORE = /[가-힣ㄱ-ㅎㅏ-ㅣ\u3040-\u30ff\u4e00-\u9fff]$/;
/** brk=true면 줄을 바꿔도 되는 자리(<wbr>, 글자 없음). inline 덩어리에 brk가 같이 있으면 그 앞에 <wbr> */
export function keepParts(text: string, room: number = ROOM.text, opt: { closeStop?: boolean } = {}): { text: string; keep: boolean; inline?: true; brk?: true; soft?: true }[] {
  const out: { text: string; keep: boolean; inline?: true; brk?: true; soft?: true }[] = [];
  const { brks, closes } = dotBreaks(text), softs = longBreaks(text, room, brks);
  const put = (t: string) => { if (t) out.push({ text: t, keep: false }); };
  const plain = (s: string, from: number) => {   // 덩어리 밖 글을 ㆍ 뒤 자리에서 가르고, 닫는 괄호+한글 한 글자는 묶는다
    let last = 0;
    for (let i = 0; i < s.length; i++) {
      if (i > 0 && brks.has(from + i)) { put(s.slice(last, i)); out.push({ text: '', keep: false, brk: true }); last = i; }
      else if (i > 0 && softs.has(from + i)) { put(s.slice(last, i)); out.push({ text: '', keep: false, brk: true, soft: true }); last = i; }
      if (opt.closeStop && /[)\]]/.test(s[i]!) && /^[.,](?!\d)/.test(s.slice(i + 1, i + 3)) && i > 0) { put(s.slice(last, i)); out.push({ text: s.slice(i, i + 2), keep: true, inline: true }); last = i + 2; i++; continue; }   // 12/27 — 닫는 괄호+쉼표·마침표(「(기술분야), 」): 사파리 26.4가 그 사이에서 줄을 바꿔 쉼표만 첫머리로 떨어진다. 켜는 곳만(closeStop) — 곧 열릴 쪽. 상세 쪽은 40KB 덜기 때문에 견준 뒤 켠다(#0a42)
      if (closes.has(from + i) && i + 1 < s.length) { put(s.slice(last, i)); out.push({ text: s.slice(i, i + 2), keep: true, inline: true }); last = i + 2; i++; }
    }
    put(s.slice(last));
  };
  let at = 0;
  for (const m of text.matchAll(LUMP)) {
    if (m.index > at) plain(text.slice(at, m.index), at);
    out.push(OPEN_ONLY.test(m[0]) || (TIGHT_ONLY.test(m[0]) && !LUMP_ONLY.test(m[0])) ? { text: m[0], keep: true, inline: true, ...(CJK_BEFORE.test(text.slice(0, m.index)) ? { brk: true as const } : {}) } : { text: m[0], keep: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) plain(text.slice(at), at);
  return out;
}

/** 12/26 — 덩어리 칸 바로 뒤 마침표·쉼표(「16일(금)이에요.」)를 그 덩어리에 넣는다. 칸 끝은 줄바꿈 자리라 마침표만 다음 줄로 떨어진다 */
export function withStop(parts: ReturnType<typeof keepParts>): ReturnType<typeof keepParts> {
  const out = parts.map((p) => ({ ...p }));
  out.forEach((p, i) => { const n = out[i + 1]; if (p.keep && n && !n.keep && /^[.,](?!\d)/.test(n.text)) { p.text += n.text[0]; n.text = n.text.slice(1); } });
  return out.filter((p) => p.text || p.brk);
}

export function weekLabel(monday: string): string {
  const s = at(monday);
  const e = new Date(s.getTime() + 6 * 86_400_000);
  return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일 ~ ${e.getUTCMonth() + 1}월 ${e.getUTCDate()}일`;
}
