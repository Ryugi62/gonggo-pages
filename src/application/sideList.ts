// 상세 왼쪽 같은 주제 목록(SPEC §110) — 상세 HTML 40KB 한도 때문에 따로 받아 그린다. 못 받으면 서버가 그린 주제 이름과 모두 보기만 남는다.
import { dayText, leftDays, leftText } from '@gonggokok/core';
import { kstToday } from './startFlow.ts';

export type SideRow = readonly [slug: string, name: string, deadline: string | null, time: string | null];
/** 지금 공고 다음 차례부터 여덟 — 지난 것과 오늘 마감은 뺀다 */
export function nearRows(rows: readonly SideRow[], slug: string, today: string, n = 8): SideRow[] {
  const at = rows.findIndex((r) => r[0] === slug);
  return [...rows.slice(at + 1), ...rows.slice(0, Math.max(at, 0))].filter((r) => r[0] !== slug && (leftDays(r[2], today) ?? 1) > 0).slice(0, n);
}
export async function drawSide(box: HTMLElement | null): Promise<void> {
  if (!box || !matchMedia('(min-width: 1101px)').matches) return;
  try {
    const r = await fetch(`/start/t/${box.dataset.n}.json`, { signal: AbortSignal.timeout?.(8000) });
    if (!r.ok) return;
    const today = kstToday(), rows = nearRows(await r.json(), box.dataset.slug!, today), last = box.querySelector('.all');
    for (const [slug, name, deadline, time] of rows) {
      const a = document.createElement('a'), b = document.createElement('span'), s = document.createElement('small');
      a.href = `/g/${slug}/`; b.textContent = name;
      s.textContent = [dayText(deadline, today), leftText(deadline, today, time)].filter(Boolean).join(', ');
      a.append(b, s); box.insertBefore(a, last);
    }
  } catch { /* 이름과 모두 보기만 남는다 */ }
}
