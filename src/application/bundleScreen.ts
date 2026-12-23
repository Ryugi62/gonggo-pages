// SPEC §72 — 묶음 쪽을 여는 순간의 날짜로 다시 나눈다. 서버가 그린 줄에서 마감이 지난 것은 DAY_SCRIPT가 이미 걷었고(hidden), 여기서는 3일 안 묶음과 건수를 맞춘다.
import { foldRows, soonLine } from './soonFold.ts';

/** 나머지가 이보다 적으면 접지 않고 모두 마감 차례로 */
export const BUNDLE_FOLD_MIN = 5;

export function arrangeBundle(root: Document, today: string): void {
  const $ = (id: string) => root.getElementById(id)!;
  const lis = [...root.querySelectorAll<HTMLElement>('.b-list li[data-row-deadline]')].filter((li) => !li.hidden);
  // 상시 모집은 줄에 9999로 적혀 있다
  const rows = lis.map((li) => ({ li, deadline: li.dataset.rowDeadline! })).sort((a, b) => (a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0));
  const { soon, rest } = foldRows(rows, today, BUNDLE_FOLD_MIN);
  $('b-rest').replaceChildren(...rest.map((r) => r.li)); $('b-soon-list').replaceChildren(...soon.map((r) => r.li));
  $('b-soon-row').hidden = $('soon').hidden = !soon.length;
  $('b-soon-row').querySelector('b')!.textContent = soonLine(soon.length);
  root.querySelectorAll('[data-b-count]').forEach((el) => { el.textContent = lis.length.toLocaleString('ko-KR'); });
  root.querySelectorAll<HTMLElement>('[data-b-some]').forEach((el) => { el.hidden = !lis.length; });
  root.querySelectorAll<HTMLElement>('[data-b-none]').forEach((el) => { el.hidden = !!lis.length; });
  root.querySelector('.b-list')!.classList.toggle('b-empty', !lis.length);
  root.querySelectorAll('.b-list .bd').forEach((el) => { if (el.textContent === 'D-day') el.textContent = '오늘 마감'; });   // 첫 화면의 줄과 같은 글자
}
