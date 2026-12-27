// SPEC §105 AC-105-10 — 신청하는 곳이 적혀 있어도 주관 기관 쪽에서 신청이 끝났으면 싣지 않는다. 순수.
// 온통청년의 상시와 12월 31일은 등록한 사람이 넣은 값이라, 기관 쪽의 신청기간과 다를 때가 많다(12/28 검수: 346개 가운데 29개가 끝나 있었다).
import { nearName, type YouthPolicy } from './youth-apply-lib.ts';

const LABEL = /(?:신청|접수|모집|공모|지원)\s?(?:기간|기한|일정)(?![가-힣])/g;
const D = String.raw`(?:['’‘]?(20\d{2}|2\d)\s?[.\-/년]\s*)?(\d{1,2})\s?[.\-/월]\s*(\d{1,2})(?!\d)\s*일?\.?`;
const GAP = String.raw`\s*(?:\([가-힣]\))?\s*(?:\d{1,2}:\d{2}|\d{1,2}시)?\s*(?:부터)?\s*`;
const SPAN = new RegExp(`^[^0-9가-힣'’‘]{0,8}${D}${GAP}(?:[~∼～–-]\\s*(?:${D})?|${D})`);
const OPEN_END = /^[^0-9가-힣]{0,8}(?:연중|상시|수시|매월|매년|예산|선착순)/;
const iso = (y: string, m: string, d: string) => `${y.length === 2 ? `20${y}` : y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;

/** 신청기간 칸마다 끝날. 끝이 안 적힌 칸(예산 소진 시, 상시)은 null */
export function applyEnds(text: string): (string | null)[] {
  const out: (string | null)[] = [];
  for (const m of text.matchAll(LABEL)) {
    const help = m[0].startsWith('지원'); // 「지원기간 최대 6년」은 돈을 주는 동안이다. 날짜가 다 적힌 것만 본다
    const rest = text.slice(m.index + m[0].length, m.index + m[0].length + 90);
    if (OPEN_END.test(rest)) { if (!help) out.push(null); continue; }
    const s = SPAN.exec(rest);
    // 「2024.12. ~ 2025.12.」처럼 날까지 안 적힌 칸은 끝날을 모른다
    if (!s) { if (!help && /^[^0-9가-힣]{0,8}['’‘]?\d/.test(rest)) out.push(null); continue; }
    const [, y1, m1, d1, y2, m2, d2, y3, m3, d3] = s, mm = m2 ?? m3, dd = d2 ?? d3;
    if (!y1 && !(y2 ?? y3)) continue; // 해를 모르면 읽지 않는다
    if (!mm || !dd) { if (!help) out.push(null); continue; }
    if (Number(mm) > 12 || Number(dd) > 31 || Number(m1) > 12) continue;
    const start = y1 ? iso(y1, m1!, d1!) : null;
    let end = iso(y2 ?? y3 ?? y1!, mm, dd);
    if (!(y2 ?? y3) && start && end < start) end = iso(String(Number(start.slice(0, 4)) + 1), mm, dd);
    out.push(end);
  }
  return out;
}
const SHUT = /(?:모집|접수|신청)(?:이|은|가)?\s?(?:마감|종료)(?:\s?(?:되었|됐|됨|!|\.)|(?!\s?(?:일|시|전|후|까지|예정|임박|기한|안내|날|\d|되|된|하|한|순|여부|[:：])))|(?:신청|접수)기간이 (?:아닙니다|종료)|조기\s?마감\s?(?:되었|됐|사유)/;
const TAKING = /(?:모집|접수|신청)\s?(?:중(?![가-힣])|가능)|신청하기|마감\s?임박/;
/** 이 말 뒤는 그 쪽이 권하는 남의 사업이다(잡아바 「경기도 의 또 다른 사업!」) */
const OTHERS = /또 다른 (?:사업|정책)/;
/** 여러 프로그램을 꾸리는 곳 — 쪽에 있는 마감이라는 말은 그 안의 프로그램 하나 것이다 */
const HUB = /센터|상담소|공간|기숙사|플랫폼/;
const DEAD_FORM = /참여할 수 없는 설문|더 이상 응답을 받지 않|응답을 더 이상 받지|no longer accepting responses/;

/** 쪽 하나에서 그 사업의 신청이 끝났다는 글. 못 찾으면 null.
 *  only = 첫 화면이거나 여러 정책이 같이 쓰는 쪽 — 다른 사업의 마감이 섞여 있어 이름 바로 뒤의 글만 본다 */
export function shutOn(text: string, name: string, today: string, only: boolean): string | null {
  text = text.split(OTHERS)[0]!;
  const dead = DEAD_FORM.exec(text);
  if (dead && !only) return dead[0];
  // 기관 쪽은 제 이름을 빼고 적는다(「진주시 청년 면접정장 대여사업」 → 「청년 면접정장 대여사업」)
  const near = nearName(text, name) || nearName(text, name.replace(/^\s*\S+[시도군구]\s+/, '')), zone = near || (only ? '' : text);
  if (!zone || (only && HUB.test(name))) return null;
  const ends = applyEnds(zone);
  if (ends.length && ends.every((e) => e !== null && e < today)) {
    const at = zone.search(LABEL);
    return zone.slice(at, at + 90).trim();
  }
  if (ends.some((e) => e !== null && e >= today)) return null;
  const word = SHUT.exec(zone);
  // 이름을 못 찾은 쪽의 마감이라는 말은 누구 것인지 모른다. 모집 중이라는 말이 같이 있어도 마찬가지다
  return word && near && !HUB.test(name) && !TAKING.test(zone.replace(SHUT, ' ')) ? zone.slice(Math.max(0, word.index - 50), word.index + 30).trim() : null;
}

/** 신청이 시작되는 날이 아직 안 왔는가. 그날이 되면 저절로 실린다 */
export const notYet = (p: YouthPolicy, today: string): string | null => {
  const m = /^(20\d{2})-?(\d{2})-?(\d{2})/.exec(p.APLY_PRD_BGNG_YMD?.trim() ?? ''), from = m && `${m[1]}-${m[2]}-${m[3]}`;
  return from && from > today ? `신청 시작 ${from}` : null;
};

/** 걸린 주소 모두. 첫 화면도 넣는다(home = 다른 사업이 섞인 첫 화면) */
export function youthLinks(p: YouthPolicy): { url: string; home: boolean }[] {
  const seen = new Map<string, boolean>();
  for (const raw of [p.APLY_URL_ADDR, p.REF_URL_ADDR1, p.REF_URL_ADDR2]) {
    const s = raw?.trim().replace(/&amp;/g, '&');
    if (!s) continue;
    try { const u = new URL(/^https?:/.test(s) ? s : `https://${s}`); seen.set(u.href, u.search.length < 2 && u.hash.length < 3 && /^\/?$|(?:main|index)(?:\.\w+)?\/?$/.test(u.pathname)); } catch { /* 주소가 아님 */ }
  }
  return [...seen].map(([url, home]) => ({ url, home }));
}

/** 사람이 열어 보고 지금 안 받는다고 정한 정책(data/youth-shut.jsonl). again = 다시 볼 날 */
export type YouthShut = { id: string; mod: string; kind: 'ended' | 'unknown' | 'none'; quote: string; source: string; checkedAt: string; again: string };
export const readShut = (jsonl: string): Map<string, YouthShut> => new Map(jsonl.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as YouthShut).map((s) => [s.id, s]));
/** 다시 볼 날 전이면 싣지 않는다. 끝난 것은 그 뒤에도 온통청년 글이 바뀌어야 규칙으로 다시 읽고, 확인 못 한 것은 그날부터 규칙으로 다시 읽는다 */
export const stillShut = (s: YouthShut | undefined, mod: string, today: string): boolean => !!s && (today < s.again || (s.kind !== 'unknown' && s.mod === mod));
