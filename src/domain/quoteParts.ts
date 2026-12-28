import { markedLines, tight } from './criteriaLines.ts';

/** SPEC §118 — 나눈 심사 기준 줄 하나를 이름, 배점, 설명 자리로 나눈다. 글자는 더하지 않고 이름과 배점 사이의 부호(· : – 괄호)만 자리로 바꾼다. 순수. */
export type QuotePart = { kind: 'item' | 'head' | 'total' | 'text'; name: string; score: string; desc: string };
/** 나눈 줄과, 그 줄을 나눌 때의 인용 */
export type QuoteLines = { q: string; lines: readonly string[] };

const N = '\\d{1,3}(?:\\.\\d+)?', S = `(?:배점|점수|Points?|Marks?)\\s?${N}|${N}\\s?(?:%|점|points?|marks?)`;
const G = '\\s*[·:：–—-]\\s*';
const HAS = new RegExp(`(?:${S})(?![\\p{L}\\d])|\\(${N}\\)`,'giu');
const TOTAL = /^\(?\s*(?:합\s*계|총\s*점|총\s*계|총\s*\d+점|total\b)|^\(\s*\d+점\s*만점\s*\)$/i;
const okScored = (n: string): boolean => n.length<=60&&/\p{L}/u.test(n)&&!/[.?!:：]\s|[,.?!]$/.test(n)&&(n.match(/\(/g)??[]).length===(n.match(/\)/g)??[]).length;
const okName = (n: string): boolean => n.length>=2&&n.length<=60&&/\p{L}/u.test(n)&&!/[.?!,]\s|[,.?!]$/.test(n)&&(n.match(/\(/g)??[]).length===(n.match(/\)/g)??[]).length;
const SCORE_AFTER = new RegExp(`^(.+?)(?:${G}|\\s+)(${S})(?![\\p{L}\\d])\\.?(?:(?:${G}|\\s+)(.+))?$`, 'iu');
const SCORE_PAREN = new RegExp(`^(.+?)\\s*\\((${S})\\)(?:(?:${G}|\\s+)(.+))?\\.?$`, 'iu');
const SCORE_LAST = new RegExp(`^(.{2,40}?)${G}(.+?)\\s*\\((${S})\\)$`, 'iu');

const only = (kind: QuotePart['kind'], desc: string): QuotePart => ({ kind, name: '', score: '', desc });
const item = (name: string, score: string, desc = ''): QuotePart => ({ kind: 'item', name, score, desc });

export function quotePart(line: string): QuotePart {
  const t = line.trim();
  if (TOTAL.test(t) && t.length <= 40) return only('total', t);
  if ((/[:：]$/.test(t) || /^\[.*\]$/.test(t) || /\(\d+점 만점\)$/.test(t)) && t.length <= 90) return only('head', t);
  if ((t.match(HAS) ?? []).length === 1) {   // 배점이 한 줄에 둘 이상이면 어느 이름 것인지 모르니 떼지 않는다
    let m = SCORE_AFTER.exec(t);
    if (m && okScored(m[1])) return item(m[1], m[2], m[3]);
    m = SCORE_PAREN.exec(t);
    if (m && okName(m[1]) && !/[:：]/.test(m[1])) return item(m[1], m[2], m[3]);
    m = SCORE_LAST.exec(t);
    if (m && okName(m[1])) return item(m[1], m[3], m[2]);
  }
  const m = /^(.{2,60}?)(?:\s+·\s+|\s*[:：]\s+|\s+[–—-]\s+)(.+)$/u.exec(t);
  if (m && okName(m[1]) && !/https?$/.test(m[1])) return item(m[1], '', m[2]);
  return only('text', t);
}

/** 인용을 줄로 — 나눈 줄은 인용의 글자와 숫자가 그때와 같을 때만(공용 코드가 띄어쓰기를 고쳐 준다), 없으면 상세와 같은 규칙(markedLines). 한 줄뿐이면 null(인용 그대로) */
export function quoteParts(quote: string | null, saved: QuoteLines | null): QuotePart[] | null {
  if (!quote) return null;
  const lines = saved && tight(saved.q) === tight(quote) ? saved.lines : markedLines(quote);
  return lines.length > 1 ? lines.map(quotePart) : null;
}

/** 접었을 때 보이는 줄 수 — 일곱까지는 다, 여덟부터 여섯(여섯째가 소제목이면 다섯) */
export const foldedCount = (ps: readonly QuotePart[]): number => (ps.length <= 7 ? ps.length : ps[5].kind === 'head' ? 5 : 6);
