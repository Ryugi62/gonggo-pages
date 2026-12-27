// 곧 열릴 공고 — 2027 창업지원사업 통합공고(중기부 제2026-693호)의 예고 줄. 정본 공고 장부와 따로 둔다:
// 마감도 신청 주소도 없는 예고라 초안·알림·캘린더 판정에 섞지 않는다. 실제 공고가 수집되면 그 공고로 잇고 목록에서 뺀다. 순수.
export type Upcoming = {
  id: string; month: string; when: string; reg: string; type: string; title: string; biz: string;
  summary: string; support: string[]; target: string; budget: string; /** 원문 괄호 속 사업예산(사업 전체). budget은 공고예산(새로 모집하는 몫) */ total?: string; gov: string; org: string; note: string; section: string; scope: string;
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
  const t = nameKey(u.title), b = nameKey(u.biz);
  const keys = [...(t.length >= MIN ? [t] : []), ...(b.length >= MIN_BIZ ? [b] : [])];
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

// ── 곧 열릴 쪽 화면(정한모양-곧열릴공고-2026-12-27) ──
/** 실제 공고 잇기(정한모양 §4): 이름 견줌만으로 켜지 않는다.
 *  live = 2027년 공고 ∧ 수행기관이 같음 ∧ 기관·운영사·멘토·추천 모집이 아님 → 줄이 「공고 떴어요」로 바뀌고 그 공고로 간다.
 *  rel  = 같은 사업이지만 기관이 내는 공고(주관기관·멘토기관·운영사·추천 모집) → 펼친 안 관련 공고 칸으로만. 애매하면 잇지 않는다 */
export type Link = { kind: 'live' | 'rel'; slug: string; name: string; deadline: string | null; rolling: boolean };
const AGENT = /주관기관|운영기관|멘토기관|수행기관|위탁기관|협력기관|운영사|멘토\s*모집|추천/;
export const orgKey = (org: string): string => org.replace(/\([^)]*\)/g, '').replace(/[^가-힣A-Za-z0-9]/g, '');
export function linkOf(u: Upcoming, open: readonly Open[], today = '0000-00-00'): Link | null {
  const t = nameKey(u.title), b = nameKey(u.biz);
  const keys = [...(t.length >= MIN ? [t] : []), ...(b.length >= MIN_BIZ ? [b] : [])];
  if (!keys.length) return null;
  const places = placesOf(u), ok = orgKey(u.org);
  let rel: Link | null = null;
  for (const o of open) {
    if (!o.rolling && o.deadline != null && o.deadline < today) continue;
    if (OLD.test(o.name)) continue;
    if (places && !places.some((p) => `${o.name} ${o.organizer ?? ''}`.includes(p))) continue;
    const k = nameKey(o.name), l = { slug: o.slug, name: o.name, deadline: o.deadline ?? null, rolling: !!o.rolling };
    // 기관이 내는 2027년 공고는 사업명 8자 열쇠로도 관련 공고로 잇는다(「모두의 창업프로젝트 멘토기관 모집」)
    if (AGENT.test(o.name)) { if (!AGENT.test(u.title) && /2027/.test(o.name) && (keys.some((x) => k.includes(x)) || (b.length >= MIN && k.includes(b)))) rel ??= { kind: 'rel', ...l }; continue; }
    if (!keys.some((x) => k.includes(x))) continue;
    const sameOrg = ok.length >= 2 && orgKey(`${o.organizer ?? ''} ${o.name}`).includes(ok);
    if (/2027/.test(o.name) && sameOrg && !AGENT.test(u.title)) return { kind: 'live', ...l };
  }
  return rel;
}

/** 둘째 줄 갈래 줄임과 예산 글 */
export const TYPE_SHORT: Record<string, string> = { '멘토링 컨설팅 교육': '멘토링·교육', '시설 공간 보육': '시설·보육', '행사 네트워크': '행사', '기술개발 (R&D)': '기술개발(R&D)' };
export const typeShort = (t: string): string => TYPE_SHORT[t] ?? t;
/** 0은 금액이 아니라 새로 모집하는 몫(공고예산)이 따로 없다는 뜻이라 쓰지 않는다(12/27 0억 원 43줄) */
export const budgetText = (b: string): string => (/[1-9]/.test(b) ? `${b.trim()}억 원` : '');
/** 펼친 곳의 예산: 공고예산과 사업 전체가 다르면 이름을 붙여 한 줄씩, 공고예산이 없으면 사업 전체만(§92) */
export function moneyText(budget: string, total = ''): string {
  const b = budgetText(budget), t = budgetText(total);
  if (!b) return t && `사업 전체 ${t}`;
  return t && t !== b ? `새로 모집 ${b}\n사업 전체 ${t}` : b;
}
/** 꼬리표 달: 원문에 두 달이면 「2~3월」(’27.2월 또는 3월, ’27.3~4월, ’27.1~ 2월), (미정)(예정)은 뺀다. 그 밖엔 month의 달 */
export function monthTag(u: Pick<Upcoming, 'month' | 'when'>): string {
  const m = Number(u.month.slice(5));
  const w = u.when.replace(/\s+/g, '');
  const r = w.match(/^’27\.(\d{1,2})(?:월?~|월또는)(\d{1,2})월/);
  if (r && Number(r[1]) === m && Number(r[2]) > m) return `${m}~${Number(r[2])}월`;
  // 원문이 늦은 달을 먼저 적었으면(①’27.5월 ②’27.3월) 묶은 달이 꼬리표에서 사라지지 않게 「3·5월」. 12/27 검수
  const ms = [...w.matchAll(/’27\.(\d{1,2})월/g)].map((x) => Number(x[1]));
  if (ms.length > 1 && ms[0] > m && ms.includes(m)) return [...new Set(ms)].sort((a, b) => a - b).join('·') + '월';
  return `${m}월`;
}
/** 펼친 곳의 예정 달: 원문을 「2027년 2월 또는 3월」처럼 */
export const whenLong = (w: string): string => w.replace(/’27\./g, '2027년 ').replace(/’(\d\d)\./g, '20$1년 ').replace(/\s+/g, ' ').trim();

/** 쪽 자료 한 줄(soon.json). l = 실제 공고 잇기, over = 예정 달이 지났는데 못 찾음 */
export type SoonRow = { id: string; m: string; tag: string; when: string; reg: string; type: string; biz: string; summary: string; support: string[]; target: string; budget: string; money: string; gov: string; org: string; l?: Link; over?: boolean };
const prevMonth = (ym: string): string => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
/** 보일 줄과 순서: 예정 달 다음 달 말까지 보이고(지남), 한 달 안은 공고 떴어요 → 전국 → 예산 큰 순. 기관이 낸 공고만 뜬 줄은 그대로 예정 */
export function soonRows(rows: readonly Upcoming[], open: readonly Open[], today: string): SoonRow[] {
  const cur = today.slice(0, 7), from = prevMonth(cur);
  const num = (b: string) => Number(b.replace(/[^\d.]/g, '')) || 0;
  return rows.filter((u) => u.month >= from).map((u): SoonRow => {
    const l = linkOf(u, open, today) ?? undefined;
    return { id: u.id, m: u.month, tag: monthTag(u), when: whenLong(u.when), reg: u.reg, type: typeShort(u.type), biz: u.biz || u.title, summary: u.summary, support: u.support, target: u.target, budget: budgetText(u.budget), money: moneyText(u.budget, u.total), gov: u.gov, org: u.org, ...(l ? { l } : {}), ...(u.month < cur && l?.kind !== 'live' ? { over: true } : {}) };
  }).sort((a, b) => (a.m !== b.m ? (a.m < b.m ? -1 : 1)
    : (+(b.l?.kind === 'live') - +(a.l?.kind === 'live')) || (+(b.reg === '전국') - +(a.reg === '전국')) || (num(b.budget) - num(a.budget)) || (a.id < b.id ? -1 : 1)));
}
/** 지원사업 탭 곧 열림 줄의 N: 오늘 달 이후이고 아직 공고 안 뜬 줄 */
export const waitingCount = (rows: readonly SoonRow[], today: string): number => rows.filter((r) => r.m >= today.slice(0, 7) && r.l?.kind !== 'live').length;
/** 찾은 말 견주기(띄어쓰기·대소문자 무시): 사업명·요약·지원 내용·맡은 곳 */
export const squash = (s: string): string => s.toLowerCase().replace(/\s+/g, '');
export const soonHit = (r: Pick<SoonRow, 'biz' | 'summary' | 'support' | 'org' | 'gov'>, q: string): boolean => { const k = squash(q); return !!k && squash([r.biz, r.summary, ...r.support, r.org, r.gov].join(' ')).includes(k); };
/** 거르기: 지역(고르면 전국도 같이, '전국만'은 전국만), 갈래, 찾은 말 */
export function soonFilter(rows: readonly SoonRow[], f: { reg?: string; type?: string; q?: string }): SoonRow[] {
  return rows.filter((r) => (!f.reg || (f.reg === '전국만' ? r.reg === '전국' : r.reg === f.reg || r.reg === '전국')) && (!f.type || r.type === f.type) && (!f.q || soonHit(r, f.q)));
}
export const SOON_REGIONS = ['전국만', '서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '전남광주', '경북', '대구', '경남', '부산', '울산', '제주'];
export const SOON_TYPES = ['사업화', '멘토링·교육', '시설·보육', '행사', '글로벌', '기술개발(R&D)', '인력'];
/** 달 칩: 1월…6월은 따로, 7월 이후는 하나로 */
export const monthChip = (m: string): string => (Number(m.slice(5)) >= 7 && m.startsWith('2027') ? '2027-07+' : m);
