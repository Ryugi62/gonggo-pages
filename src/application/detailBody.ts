import type { UniqueBlock } from '../domain/googleIndexBody.ts';

/** SPEC §64 — 상세 한 건의 자료(kit·prep 인용 칸)에서 고유 본문 블록을 만든다. 칸은 원문을 그대로 옮긴 값이라 문장을 만들지 않는다. */
export type DetailBodyInput = {
  quote: string | null; // 상세에 이미 보이는 자격 인용 — 같은 문장은 고유 본문이 아니라 다시 싣지 않는다
  kit?: { purposeQuote?: string | null; criteriaQuote?: string | null; judgesQuote?: string | null };
  prep?: { judging?: string | null; deliverable?: string | null };
};

const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

export function detailBodyBlocks(input: DetailBodyInput): UniqueBlock[] {
  const shown = input.quote ? norm(input.quote) : '';
  const pick = (...vals: (string | null | undefined)[]) => {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const v of vals) {
      const line = v?.trim();
      if (!line) continue;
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

export const LEAD_LINES = 3;
/** SPEC §66 — 옮긴 공고 내용에서 자격 칸과 같은 줄을 빼고, 앞 세 줄(보이는 몫)과 나머지(펴서 보는 몫)로 나눈다 */
export function splitBody(lines: readonly string[], quote: string | null | undefined): { lead: string[]; rest: string[] } {
  const shown = quote ? norm(quote) : '';
  const kept = lines.filter((l) => !(shown && l.length >= 14 && shown.includes(norm(l))));
  if (kept.length <= LEAD_LINES + 1) return { lead: kept, rest: [] }; // 한 줄 남기고 접지 않는다
  return { lead: kept.slice(0, LEAD_LINES), rest: kept.slice(LEAD_LINES) };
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
    const less = at < 0 ? '' : m[0].slice(0, at) + '</details>';
    out = out.slice(0, m.index) + (less.includes('<p ') ? less : '') + out.slice(m.index + m[0].length);
  }
  return out;
}
