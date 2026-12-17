/**
 * SPEC §64 — 구글 색인 3차: 열린 상세의 `고유 본문 블록`(원문 요약 · 심사 기준 · 준비물).
 * 도메인 순수 함수(I/O·프레임워크 없음). 문장은 만들지 않는다 — 원문 부분 문자열인 줄만 남긴다(AC-64-3).
 */
export type UniqueBlockKind = 'summary' | 'criteria' | 'prep';
export type UniqueBlock = { kind: UniqueBlockKind; lines: string[] };

export type UniqueBodyInput = {
  source: string | null;   // 공고 원문 텍스트(없으면 블록 0)
  summary: readonly string[];
  criteria: readonly string[];
  prep: readonly string[];
};

const ORDER: readonly UniqueBlockKind[] = ['summary', 'criteria', 'prep'];
/** 블록 하나의 머리글·감싸는 표식 몫(바이트) — 예산 계산용 */
export const BLOCK_OVERHEAD_BYTES = 24;

const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const bytes = (s: string) => new TextEncoder().encode(s).length;

export function uniqueBodyBlocks(input: UniqueBodyInput): UniqueBlock[] {
  if (!input.source) return [];
  const src = norm(input.source);
  if (!src) return [];
  const out: UniqueBlock[] = [];
  for (const kind of ORDER) {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const raw of input[kind]) {
      const line = raw.trim();
      const key = norm(line);
      if (!key || seen.has(key) || !src.includes(key)) continue;
      seen.add(key);
      lines.push(line);
    }
    if (lines.length) out.push({ kind, lines });
  }
  return out;
}

/** 고유 본문 글자 수(공백 포함 줄 길이 합) — 성공 조건 중앙값 ≥600의 재료 */
export function uniqueBodyChars(blocks: readonly UniqueBlock[]): number {
  return blocks.reduce((n, b) => n + b.lines.reduce((m, l) => m + l.length, 0), 0);
}

/** 고유 / (고유 + 공통 행) — 성공 조건 중앙값 ≥0.5의 재료 */
export function uniqueRatio(blocks: readonly UniqueBlock[], commonChars: number): number {
  const u = uniqueBodyChars(blocks);
  const total = u + Math.max(0, commonChars);
  return total === 0 ? 0 : u / total;
}

/** 상세 ≤40KB 예산 — 남은 바이트를 넘으면 뒤 블록의 뒤 줄부터 덜고, 빈 블록은 뺀다 */
export function fitBlocksToBudget(blocks: readonly UniqueBlock[], budgetBytes: number): UniqueBlock[] {
  const work = blocks.map((b) => ({ kind: b.kind, lines: [...b.lines] }));
  const cost = () => work.reduce((n, b) => n + BLOCK_OVERHEAD_BYTES + b.lines.reduce((m, l) => m + bytes(l), 0), 0);
  while (work.length && cost() > budgetBytes) {
    const last = work[work.length - 1];
    last.lines.pop();
    if (!last.lines.length) work.pop();
  }
  return work;
}
