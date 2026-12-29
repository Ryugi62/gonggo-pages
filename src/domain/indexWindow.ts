export const FIRST_ROWS = 30;
export function nextLimit(limit: number, cause: 'scroll' | 'button') {
  if (cause === 'button') return limit + 100;
  return limit < 90 ? Math.min(90, limit + FIRST_ROWS) : limit;
}
export function splitIndex<T>(rows: T[], urgent: (row: T) => boolean, fold: boolean) {
  const soon: T[] = [], main: T[] = [];
  if (fold) for (const row of rows) (urgent(row) ? soon : main).push(row);
  return main.length >= 5 ? { soon, main } : { soon: [] as T[], main: rows };
}
