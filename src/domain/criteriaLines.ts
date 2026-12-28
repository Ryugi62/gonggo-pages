import { decodeEntities } from './extract.ts';
import { quoteLines } from './displayText.ts';

/** SPEC §116 — 한 줄로 붙은 심사 기준 인용을 원문의 줄과 표 행 자리에서 나눈다. 글자는 원문 그대로, 숫자만 있는 칸 앞에 그 표의 머리글을 붙일 뿐이다. 순수. */
type Seg = { text: string; line: number; col: number; row: boolean; names: readonly string[] | null };

const LONG = 400;
const SCORE = /^(?:배점|점수|비중|비율|가중치|points?|marks?|score|weight(?:age|ing)?)(?:\s*\(.*\))?$/i;
const HEAD = /^(?:평가|심사|채점)?\s*(?:항목|기준|요소|내용|지표|구분|부문)$|^(?:세부\s*)?(?:평가|심사)\s*(?:항목|기준|내용)$|^(?:criteri(?:a|on)|parameters?|description|details?)$/i;
const BULLET = /^(?:[-–—•·●○◦■□▪▶※*✔️✅ㅇ]\s*)+/u;
const BARE = /^\d{1,3}(?:\.\d+)?$/;
const CONTACT = /^for\s+(?:any\s+)?quer(?:y|ies)\b/i;
const LONE = /^\d{1,3}\s*(?:%|점|points?|marks?)$/i;
const TOTAL = /^(?:합\s*계|총\s*점|총\s*계|계|total)$/i;
const BLOCK = /<\/?(?:br|p|div|li|ul|ol|h[1-6]|tr|table|tbody|thead|section|article|blockquote|dl|dt|dd)\b[^>]*>/gi;

const NAMED: Record<string, string> = { nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', middot: '·', rarr: '→', times: '×', le: '≤', ge: '≥' };
const plain = (h: string): string => {
  let t = h.replace(/<[^>]*>/g, '');
  for (let i = 0; i < 3; i++) t = decodeEntities(t).replace(/&([a-z]{2,6});/g, (m, n: string) => NAMED[n] ?? m);
  return t.replace(/<[^>]*>/g, ' ').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
};
/** 심사 기준 자리에 딸려 온 사이트 단추 글(기업마당) — 상세와 준비 화면이 같이 거른다 */
export const SITE_BUTTONS = /바로보기\s*다운로드|정보에 만족하셨나요/;
/** 맞춰 볼 때 쓰는 글자 — 글머리표, 줄표, 따옴표는 사이트마다 달리 옮겨서 뺀다 */
const SOLID = /[\p{L}\p{Nd}%]/u;
export const tight = (s: string): string => [...s].filter((c) => SOLID.test(c)).join('');

/** 원문에서 글이 든 HTML — unstop은 공개 자료의 details와 그 뒤에 이어 읽은 overall_prizes, 나머지는 쪽 전체 */
function htmlsOf(raw: string): string[] {
  if (raw.trimStart().startsWith('{')) {
    try { const d = JSON.parse(raw), c = d?.data?.competition ?? d?.data ?? d; return typeof c?.details === 'string' ? [`${c.details}<p>${c.overall_prizes ?? ''}</p>`] : []; } catch { return []; }
  }
  const inner = [...raw.matchAll(/"(?:content|description|detail|detailText|body|html)"\s*:\s*"((?:[^"\\]|\\.){40,})"/g)]
    .flatMap((m) => { try { return [JSON.parse(`"${m[1]}"`) as string]; } catch { return []; } });
  return [raw.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' '), ...inner];
}

function segsOf(html: string): Seg[] {
  const out: Seg[] = [];
  let line = 0;
  const flow = (h: string) => { for (const x of h.split(BLOCK)) { const text = plain(x); if (text) out.push({ text, line: line++, col: 0, row: false, names: null }); } };
  /** 목록 한 칸 안의 줄바꿈은 이름과 설명 사이다 — 한 줄로 */
  const list = (h: string) => {
    let at = 0;
    for (const m of h.matchAll(/<li\b[^>]*>((?:(?!<\/?(?:li|ul|ol|table)\b)[\s\S])*)<\/li>/gi)) {
      flow(h.slice(at, m.index)); at = m.index + m[0].length;
      const parts = m[1]!.split(BLOCK).map(plain).filter(Boolean);
      if (parts.length === 2 && parts[0]!.length <= 60 && parts.join('').length <= LONG) { parts.forEach((text, col) => out.push({ text, line, col, row: true, names: null })); line++; } else flow(m[1]!);
    }
    flow(h.slice(at));
  };
  let at = 0;
  for (const m of html.matchAll(/<table\b[^>]*>((?:(?!<table\b)[\s\S])*?)<\/table>/gi)) {
    const rows = [...m[1]!.matchAll(/<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/tr>|$)/gi)].map((r) => [...r[1]!.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)(?=<t[dh]\b|<\/t[dh]>|$)/gi)].map((c) => plain(c[1]!.replace(BLOCK, ' '))));
    if (!rows.some((r) => r.filter(Boolean).length > 1) || rows.flat().some((c) => c.length > LONG)) continue; // 자리 잡으려고 쓴 표는 보통 글
    list(html.slice(at, m.index)); at = m.index + m[0].length;
    const head = rows[0]!.every((c) => !c || SCORE.test(c) || HEAD.test(c)) ? rows[0]! : null;
    for (const [i, r] of rows.entries()) { r.forEach((text, col) => { if (text) out.push({ text, line, col, row: true, names: head && i ? head : head ? [] : null }); }); line++; }
  }
  list(html.slice(at));
  return out;
}

/** 원문이 처음부터 「이름 25% 이름 25% …」로 붙여 적은 표 — 비율이 모두 더해 100일 때만 나눈다 */
function byShare(l: string): string[] {
  const parts = l.match(/[^%]+?\s\d{1,3}%/g) ?? [];
  return parts.length > 2 && !l.replace(/[^%]+?\s\d{1,3}%/g, '').trim() && !parts.some((p) => /^\s*[,/]/.test(p)) && parts.reduce((n, p) => n + Number(/(\d+)%$/.exec(p)![1]), 0) === 100 ? parts.map((p) => p.trim()) : [l];
}

const join = (cells: readonly string[]): string => cells.reduce((a, c) => (!a ? c : /[:：\-–—]$/.test(a) || /^[:：(\-–—]/.test(c) ? `${a} ${c}` : `${a} · ${c}`), '');

/** 나눌 자리가 없거나 원문과 글자가 다르면 null(인용을 그대로 쓴다) */
export function criteriaLines(quote: string, raw: string): string[] | null {
  const cut = /…\s*$/.test(quote), want = tight(quote.replace(/…\s*$/, ''));
  if (want.length < 6) return null;
  for (const html of htmlsOf(raw)) {
    const segs = segsOf(html), all = segs.map((s) => tight(s.text)), from = all.join('').indexOf(want);
    if (from < 0) continue;
    const to = from + want.length, rows = new Map<number, { s: Seg; text: string }[]>();
    let n = 0;
    for (const [i, s] of segs.entries()) {
      const a = Math.max(from, n) - n, b = Math.min(to, n + all[i]!.length) - n;
      n += all[i]!.length;
      if (b > a) rows.set(s.line, [...(rows.get(s.line) ?? []), { s, text: slice(s.text, a, b) }]);
    }
    const lines = [...rows.values()].flatMap((cells) => {
      if (cells[0]!.s.names?.length === 0) return []; // 표 머리글 줄
      if (!cells[0]!.s.row) return byShare(cells[0]!.text);
      if (cells.some((c) => byShare(c.text).length > 1)) return cells.flatMap((c) => byShare(c.text));
      const [first, ...rest] = cells;
      if (first && rest[0] && TOTAL.test(first.text) && BARE.test(rest[0].text)) return [join([`${first.text} ${rest[0].text}`, ...rest.slice(1).map((c) => c.text)])];
      return [join(cells.map(({ s, text }) => { const name = s.names?.[s.col]; return name && SCORE.test(name) && BARE.test(text) ? `${name} ${text}` : text; }))];
    }).map((l) => l.replace(BULLET, '').trim()).filter((l) => /[\p{L}\p{N}]/u.test(l));
    for (let i = lines.length - 1; i > 0; i--) if (LONE.test(lines[i]!)) lines.splice(i - 1, 2, `${lines[i - 1]} · ${lines[i]}`); // 배점만 따로 한 줄이던 것
    if (lines.length && HEAD.test(lines[0]!)) lines.shift();
    const ask = lines.findIndex((l) => CONTACT.test(l)); // 문의 이름과 전화는 심사 기준이 아니다
    if (ask > 0) lines.splice(ask);
    for (let i = lines.length - 1; i > 0; i--) if (/^[a-z]/.test(lines[i]!) && /[a-z,]$/.test(lines[i - 1]!) && lines[i - 1]!.length > 40) lines.splice(i - 1, 2, `${lines[i - 1]} ${lines[i]}`); // 문장 가운데서 바꾼 줄
    if (lines.length) lines[0] = lines[0]!.replace(/^[\s:：,.·]+/, '');
    if (/^\(?\d{1,3}%\)?\s*:?$/.test(lines[0] ?? '')) lines.shift(); // 이름표 「Judging (100%):」의 꼬리
    if (cut && ask < 1 && lines.length) lines.push(`${lines.pop()}…`);
    return lines.length > 1 ? lines : null;
  }
  return null;
}

/** SOLID 글자 a번째부터 b번째 앞까지, 뒤에 붙은 부호째 */
function slice(text: string, a: number, b: number): string {
  let n = 0, out = '';
  for (const c of text) { const solid = SOLID.test(c); if (n >= a && (n < b || (!solid && n === b))) out += c; if (solid) n += c.length; }
  return out.trim();
}

/** 원문을 맞춰 볼 수 없을 때 — 한국어 인용 안에 목록 표시(- , ①)가 두 번 넘게 있으면 그 앞에서만 나눈다 */
export function markedLines(quote: string): string[] {
  const share = byShare(quote);
  if (share.length > 1 || !/[가-힣]/.test(quote)) return share;
  const lines = quoteLines(quote).map((l) => l.replace(/^-\s+/, '').trim()).filter(Boolean);
  return lines.length > 1 ? lines : [quote];
}
