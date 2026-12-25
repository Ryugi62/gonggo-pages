// SPEC §82 — 수집기가 남긴 기업마당 열린 목록 읽기. 화면이 안 쓰는 파일이라 화면 잠금에 안 걸리게 scripts에 둔다.
/** 수집기가 오늘 끝까지 읽어 둔 열린 목록(.cache/bizinfo-open.json)의 번호. 다른 날 것, 끝까지 못 읽은 것, 망가진 것은 null */
export function savedOpenIds(raw: string, today: string): Set<string> | null {
  try {
    const o = JSON.parse(raw) as { date?: string; whole?: boolean; ids?: string[] };
    return o.date === today && o.whole === true && o.ids?.length ? new Set(o.ids) : null;
  } catch { return null; }
}
