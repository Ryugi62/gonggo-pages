// 곧 열릴 공고 — 2027 창업지원사업 통합공고(중기부 제2026-693호)의 예고 줄. 정본 공고 장부와 따로 둔다:
// 마감도 신청 주소도 없는 예고라 초안·알림·캘린더 판정에 섞지 않는다. 실제 공고가 수집되면 그 공고로 잇고 목록에서 뺀다. 순수.
export type Upcoming = {
  id: string; month: string; when: string; reg: string; type: string; title: string; biz: string;
  summary: string; support: string[]; target: string; budget: string; gov: string; org: string; note: string; section: string; scope: string;
};
type Open = { slug: string; name: string; deadline?: string | null; rolling?: boolean; organizer?: string | null };
const ROLE = /주관기관|운영기관|멘토기관|수행기관|위탁기관|협력기관/;
const OLD = /20(2[0-6])\s*년|제\s*\d+\s*차/; // 예고는 2027년 사업이라 2026년 이전 판·차수 공고와 잇지 않는다

export const nameKey = (s: string): string =>
  s.replace(/20\d\d\s*년?\s*도?/g, '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^가-힣A-Za-z0-9]/g, '');

/** 지방 사업은 같은 이름이 지역마다 있어(창업보육센터 입주기업 모집 등) 지역(시도 또는 시군구)이 공고 이름이나 주최에 있어야 잇는다. 전국은 null */
export function placesOf(u: Pick<Upcoming, 'scope' | 'reg' | 'gov'>): string[] | null {
  if (u.scope !== '지방') return null;
  const out = new Set<string>(u.reg.length <= 2 ? [u.reg] : []);
  for (const m of u.gov.matchAll(/([가-힣]{1,4}?)(?:특별자치)?(?:특별|광역)?(?:시|군|구|도)(?=[가-힣(]|$)/g)) if (m[1].length >= 2) out.add(m[1]);
  return [...out];
}
const MIN = 8, MIN_BIZ = 12;
/** 예고 줄과 같은 실제 공고의 slug, 없으면 null. 지금 열린(마감 ≥ today 또는 상시) 2027년 판 공고만 본다.
 *  모집공고명 열쇠(8자 이상)나 사업명 열쇠(12자 이상, 짧은 사업명은 흔한 말이라)가 공고 이름 열쇠에 들어 있고, 모집 대상(주관기관/기업)이 같아야 같다 */
export function matchOpen(u: Upcoming, open: readonly Open[], today = '0000-00-00'): string | null {
  const keys = [[u.title, MIN], [u.biz, MIN_BIZ]].map(([s, n]) => [nameKey(s as string), n] as const).filter(([k, n]) => k.length >= n).map(([k]) => k);
  if (!keys.length) return null;
  const role = ROLE.test(u.title), places = placesOf(u);
  for (const o of open) {
    if (!o.rolling && o.deadline != null && o.deadline < today) continue;
    if (OLD.test(o.name) || ROLE.test(o.name) !== role) continue;
    if (places && !places.some((p) => `${o.name} ${o.organizer ?? ''}`.includes(p))) continue;
    const k = nameKey(o.name); if (keys.some((x) => k.includes(x))) return o.slug;
  }
  return null;
}

export type MonthGroup = { month: string; items: Upcoming[]; opened: { item: Upcoming; slug: string }[] };
/** today(YYYY-MM-DD, KST)의 달부터 달별로 묶는다. 실제 공고가 뜬 줄은 opened로 따로 */
export function upcomingByMonth(rows: readonly Upcoming[], open: readonly Open[], today: string): MonthGroup[] {
  const from = today.slice(0, 7), m = new Map<string, MonthGroup>();
  for (const u of rows) {
    if (u.month < from) continue;
    const g = m.get(u.month) ?? { month: u.month, items: [], opened: [] };
    const slug = matchOpen(u, open, today);
    if (slug) g.opened.push({ item: u, slug }); else g.items.push(u);
    m.set(u.month, g);
  }
  return [...m.values()].sort((a, b) => (a.month < b.month ? -1 : 1));
}
