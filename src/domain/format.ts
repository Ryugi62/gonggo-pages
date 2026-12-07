const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const at = (d: string) => new Date(`${d}T12:00:00Z`);

export function dDay(deadline: string, today: string): number {
  return Math.round((at(deadline).getTime() - at(today).getTime()) / 86_400_000);
}

export function dDayLabel(deadline: string | null, today: string): string {
  if (!deadline) return '상시';
  const n = dDay(deadline, today);
  if (n < 0) return '마감';
  return n === 0 ? 'D-day' : `D-${n}`;
}

/** today를 주면 오늘과 해가 다른 날짜에 연도를 붙인다(「9월 30일」이 지난 날로 읽히지 않게, 웹 11회차 r1) */
export function formatDate(date: string, today?: string): string {
  const d = at(date);
  const year = today && today.slice(0, 4) !== date.slice(0, 4) ? `${d.getUTCFullYear()}년 ` : '';
  return `${year}${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${DOW[d.getUTCDay()]})`;
}

export function weekLabel(monday: string): string {
  const s = at(monday);
  const e = new Date(s.getTime() + 6 * 86_400_000);
  return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일 ~ ${e.getUTCMonth() + 1}월 ${e.getUTCDate()}일`;
}
