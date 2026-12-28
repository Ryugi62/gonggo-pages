// 상세 왼쪽 같은 주제 목록(SPEC §110) — 상세 HTML 40KB 한도 때문에 따로 받아 그린다. 못 받으면 서버가 그린 주제 이름과 모두 보기만 남는다.
import { dayText, leftDays, leftText } from '@gonggokok/core';
import { kstToday } from './startFlow.ts';

export type SideRow = readonly [slug: string, name: string, deadline: string | null, time: string | null];
/** 지금 공고 다음 차례부터 여덟 — 지난 것과 오늘 마감은 뺀다 */
export function nearRows(rows: readonly SideRow[], slug: string, today: string, n = 8): SideRow[] {
  const at = rows.findIndex((r) => r[0] === slug);
  return [...rows.slice(at + 1), ...rows.slice(0, Math.max(at, 0))].filter((r) => r[0] !== slug && (leftDays(r[2], today) ?? 1) > 0).slice(0, n);
}
type Wide = Pick<MediaQueryList, 'matches' | 'addEventListener'>;
/** PC 폭이면 바로, 좁게 열었으면 처음 넓어질 때 한 번만 그린다(폰은 목록을 받지 않는다) */
export function onceWide(wide: Wide, draw: () => void): void {
  if (wide.matches) draw();
  else wide.addEventListener('change', draw, { once: true });   // 좁은 데서 처음 바뀌면 늘 넓어진 것이다
}
export function drawSide(box: HTMLElement | null): void {
  if (box) onceWide(matchMedia('(min-width: 1101px)'), () => void fillSide(box));
}
async function fillSide(box: HTMLElement): Promise<void> {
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
