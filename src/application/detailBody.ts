import type { UniqueBlock } from '../domain/googleIndexBody.ts';
import { HEAD_MARK } from '../domain/bodyExtract.ts';

/** SPEC §64 — 상세 한 건의 자료(kit·prep 인용 칸)에서 고유 본문 블록을 만든다. 칸은 원문을 그대로 옮긴 값이라 문장을 만들지 않는다. */
export type DetailBodyInput = {
  quote: string | null; // 상세에 이미 보이는 자격 인용 — 같은 문장은 고유 본문이 아니라 다시 싣지 않는다
  kit?: { purposeQuote?: string | null; criteriaQuote?: string | null; judgesQuote?: string | null };
  prep?: { judging?: string | null; deliverable?: string | null };
};

const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

/** 문장 중간에서 잘려 시작하거나, 괄호 짝이 깨졌거나, 포털이 붙인 글이 섞인 인용 — 고쳐 쓰지 않고 싣지 않는다 */
const broken = (q: string): boolean => {
  if (/^(?:에|을|를|이|가|은|는|의|로|으로|와|과|및)\s/.test(q) || /콘테스트코리아|씽굿|해시태그|\S@\S/.test(q)) return true;
  let depth = 0;
  for (const c of q.replace(/(^|[\s,.])(?:\d{1,2}|[가-하a-z])\)/gi, '$1')) { if (c === '(') depth++; else if (c === ')' && --depth < 0) return true; }
  return false;
};

export function detailBodyBlocks(input: DetailBodyInput): UniqueBlock[] {
  const shown = input.quote ? norm(input.quote) : '';
  const pick = (...vals: (string | null | undefined)[]) => {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const v of vals) {
      const line = v?.trim();
      if (!line || broken(line)) continue;
      const key = norm(line);
      if (!key || seen.has(key) || (shown && shown.includes(key))) continue;
      seen.add(key);
      lines.push(line);
    }
    return lines;
  };
  const out: UniqueBlock[] = [];
  const add = (kind: UniqueBlock['kind'], lines: string[]) => { if (lines.length) out.push({ kind, lines }); };
  add('summary', pick(input.kit?.purposeQuote));
  add('criteria', pick(input.kit?.criteriaQuote, input.kit?.judgesQuote, input.prep?.judging));
  add('prep', pick(input.prep?.deliverable));
  return out;
}

export const isBodyHead = (l: string): boolean => l.startsWith(HEAD_MARK);
export const bodyText = (l: string): string => (isBodyHead(l) ? l.slice(HEAD_MARK.length) : l);
export const isEnglishBody = (lines: readonly string[]): boolean => lines.length > 0 && !lines.some((l) => /[가-힣]/.test(l));

/** 접힌 채 보이는 높이(폰 390 폭에서 글 줄 수) */
export const LEAD_ROWS = 6;
const ROW_CHARS = 23; // 폭 350 ÷ 글자 15
const rowsOf = (l: string): number => Math.max(1, Math.ceil([...bodyText(l)].reduce((n, c) => n + (/[ㄱ-힣一-龥]/.test(c) ? 1 : /\s/.test(c) ? 0.3 : 0.55), 0) / ROW_CHARS));
export const bodyRows = (lines: readonly string[]): number => lines.reduce((n, l) => n + rowsOf(l), 0);

const TOPIC = /주제|개요|소개|배경|목적|내용|분야|부문|미션|장르|프로그램|활동$|overview|about|theme|track|problem|description|how it works/i;
const BENEFIT = /혜택|시상|상금|특전|지원내용|지원규모|prize|award|reward|perk|benefit/i;
const LEGAL = /「[^」]*(?:법률?|조례|시행령|규정)」|제\d+조|결격|제한받지/;
const WHO = /(?:기업|업체|자|사람|단체|법인|청년|학생)(?:으?로서|이며|만\s*신청)|소재한|영위하는/;
const PAY = /지원(?:$|합|함|금|\s*(?:내용|규모|한도))|최대|\d\s*(?:만|천|억|백만)\s*원|상금/;

type Part = { head: string | null; lines: string[] };
/** 이름표 없는 글 — 첫 줄 다음에 법 조항·자격이 오면 지원 내용이 시작되는 줄부터 앞으로 */
function payFirst(ls: string[]): string[] {
  const at = ls.findIndex((l, i) => i > 0 && PAY.test(l) && !LEGAL.test(l) && !WHO.test(l));
  const before = ls.slice(1, Math.max(1, at));
  if (at < 2 || !before.some((l) => LEGAL.test(l) || WHO.test(l))) return ls;
  const after = ls.slice(at);
  const max = after.findIndex((l) => /최대.*원/.test(l) && !LEGAL.test(l)); // 얼마까지인지는 접지 않는다
  return [ls[0], ...(max > 0 ? [after[max]] : []), ...after.filter((_, i) => i !== max || max === 0), ...before];
}
function partsOf(lines: readonly string[]): Part[] {
  const parts: Part[] = [{ head: null, lines: [] }];
  for (const l of lines) if (isBodyHead(l)) parts.push({ head: l, lines: [] }); else parts.at(-1)!.lines.push(l);
  return parts.filter((p) => p.lines.length);
}
const rank = (p: Part): number => (!p.head ? 0 : BENEFIT.test(p.head.replace(/\s/g, '')) ? 2 : TOPIC.test(p.head) ? 1 : 3);
/** 긴 한 문단을 문장이 끝난 자리에서 나눈다. 자리가 없으면 통째로 보인다 */
function cut(line: string, rows: number): [string, string] {
  const ends = [...line.matchAll(/(?:[다요]\.|[.!?])(?=\s)/g)].map((m) => m.index + m[0].length).filter((i) => rowsOf(line.slice(0, i)) <= rows);
  const at = ends.at(-1);
  return at ? [line.slice(0, at), line.slice(at).trim()] : [line, ''];
}

/**
 * SPEC §66 — 옮긴 공고 내용에서 자격 칸과 같은 줄을 빼고, 무슨 공고인지 → 혜택 → 나머지 순서로 놓은 뒤
 * 보이는 몫(여섯 줄 높이)과 펴서 보는 몫으로 나눈다. 글은 고치지 않는다.
 */
export function splitBody(lines: readonly string[], quote: string | null | undefined): { lead: string[]; rest: string[] } {
  const shown = quote ? norm(quote) : '';
  const parts = partsOf(lines.filter((l) => isBodyHead(l) || !(shown && l.length >= 14 && shown.includes(norm(l)))));
  const all = parts.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
    .flatMap(({ p }) => (p.head ? [p.head, ...p.lines] : payFirst(p.lines)));
  if (bodyRows(all) <= LEAD_ROWS + 2) return { lead: all, rest: [] }; // 두 줄 남기고 접지 않는다
  const lead: string[] = [];
  let i = 0;
  while (i < all.length) {
    const next = all.slice(i, i + (isBodyHead(all[i]) ? 2 : 1)); // 이름표는 첫 내용과 함께만 보인다
    const now = bodyRows(lead), then = now + bodyRows(next);
    if (then > LEAD_ROWS && !(lead.length && now <= LEAD_ROWS - 2 && then <= LEAD_ROWS + 2)) break;
    lead.push(...next);
    i += next.length;
  }
  const rest = all.slice(i);
  if (!lead.length) { // 첫 내용 줄부터 높이를 넘는다
    if (isBodyHead(rest[0])) lead.push(rest.shift()!);
    const [a, b] = cut(rest.shift()!, LEAD_ROWS - bodyRows(lead));
    lead.push(a);
    if (b) rest.unshift(b);
  }
  return bodyRows(rest) <= 2 ? { lead: [...lead, ...rest], rest: [] } : { lead, rest };
}

export const PAGE_MAX = 40 * 1024;
/** 상세 40KB 한도 — 넘친 쪽만, 접어 둔 공고 내용의 뒤 줄부터 덜어 낸다(빌드 뒤 실제 크기로 판단). 다 덜면 접는 칸째 뺀다 */
export function trimPage(html: string, max = PAGE_MAX): string {
  const size = (s: string) => new TextEncoder().encode(s).length;
  let out = html;
  while (size(out) > max) {
    const m = /<details class="fold body-more"[^>]*>[\s\S]*?<\/details>/.exec(out);
    if (!m) break;
    const at = m[0].lastIndexOf('<p ');
    const tail = m[0].slice(m[0].lastIndexOf('</p>') + 4); // 끝의 접기 단추
    const less = at < 0 ? '' : m[0].slice(0, at).replace(/<h3[^>]*>[^<]*<\/h3>\s*$/, '') + tail;
    out = out.slice(0, m.index) + (less.includes('<p ') ? less : '') + out.slice(m.index + m[0].length);
  }
  return out;
}
