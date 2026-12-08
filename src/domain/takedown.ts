// SPEC §56 — 게시 종료 목록. 순수 함수(파일 읽기는 composition root).
export interface TakedownEntry { url?: string; slug?: string; name?: string; requestedAt?: string; reason?: string }

const urlKey = (u: string) => u.trim().replace(/#.*$/, '').replace(/\/$/, '');

/** 원문 주소(끝 `/`·`#` 무시)·slug·이름(앞뒤 공백 무시) 중 하나라도 같으면 게시 종료 대상 */
export function isTakenDown(l: { url: string; slug: string; name: string }, list: readonly TakedownEntry[]): boolean {
  return list.some((t) =>
    (!!t.url && urlKey(t.url) === urlKey(l.url)) ||
    (!!t.slug && t.slug === l.slug) ||
    (!!t.name && t.name.trim() === l.name.trim()));
}
