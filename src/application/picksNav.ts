// 맞는 대회 카드 넘김·메타 줄 — 순수 판정(DOM·fetch를 모른다). 12/07 웹 검수 막힘 2·감점 4.

/** ←/→/Home/End로 옮길 카드 번호. 끝에서 멈추고, 다른 키는 null(아무 일 없음). */
export function stepPick(i: number, key: string, n: number): number | null {
  if (n < 1) return null;
  const last = n - 1;
  if (key === 'ArrowRight') return Math.min(i + 1, last);
  if (key === 'ArrowLeft') return Math.max(i - 1, 0);
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return null;
}

/** 카드 메타 줄(분야 · 상금 · 주최) — 맞는 이유가 이미 상금이면 같은 말을 두 번 하지 않게 상금을 뺀다. */
export function metaLine(l: { category?: string | null; prize?: string | null; organizer?: string | null }, why: string | null): string {
  const prizeIsWhy = !!why && why.startsWith('상금 최고');
  return [l.category, prizeIsWhy ? null : l.prize, l.organizer].filter(Boolean).join(' · ');
}
