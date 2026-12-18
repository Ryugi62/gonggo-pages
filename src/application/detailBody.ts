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
