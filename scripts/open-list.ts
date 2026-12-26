// SPEC §82 — 수집기가 남긴 기업마당 열린 목록 읽기. 화면이 안 쓰는 파일이라 화면 잠금에 안 걸리게 scripts에 둔다.
/** 수집기가 오늘 끝까지 읽어 둔 열린 목록(.cache/bizinfo-open.json)의 번호. 다른 날 것, 끝까지 못 읽은 것, 망가진 것은 null */
export function savedOpenIds(raw: string, today: string): Set<string> | null {
  try {
    const o = JSON.parse(raw) as { date?: string; whole?: boolean; ids?: string[] };
    return o.date === today && o.whole === true && o.ids?.length ? new Set(o.ids) : null;
  } catch { return null; }
}

/** SPEC §84 — 끝났다고 원문에서 확인한 공고(closed)는 이미 실린 쪽만 끝난 쪽으로 남기고, 처음 들어오는 것은 쪽을 만들지 않는다 */
export const dropShutNew = <T extends { url: string }>(fresh: T[], prev: { url: string }[], fixes: ReadonlyMap<string, { closed?: boolean }>): T[] => {
  const had = new Set(prev.map((l) => l.url));
  return fresh.filter((l) => had.has(l.url) || !fixes.get(l.url)?.closed);
};
