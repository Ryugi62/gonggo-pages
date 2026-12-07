// 목록·추천 재료 정리(12/07 웹 재검수 r1·r2 「토스다움」 −2) — 시험 데이터·퀴즈·공고 아닌 글을 빼고, 여러 사이트에 오른 같은 대회는 한 줄로.
// 상세 주소(/g/<slug>/)는 지우지 않는다 — 이 함수는 목록·찾기·추천이 읽는 줄만 줄인다. DOM·fetch를 모른다(core contestKey 한 곳).
import { contestKey } from '@gonggokok/core';

interface Row { slug: string; name: string; deadline: string | null; organizer: string | null; url?: string; clauses?: readonly unknown[] }

/** 마감이 이만큼(일) 넘게 멀고 외국 대회 플랫폼(Unstop)에서 온 글은 공고로 보지 않는다 — 실측: 현재 데이터에서 이 꼴은 블로그 글 1건 */
const FAR_DAYS = 300;
const HANGUL = /[가-힯]/;
const TEST_NAME = /^(?:[a-z]+\s+)?test\s*\d*$/i;
const days = (a: string, b: string): number => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000);

/** 시험 데이터(「hacks test」)·퀴즈(Unstop /quiz/, 「Test 3」)·D-300 넘는 영문 글 — 공고가 아니다 */
export function isNoiseListing(l: Pick<Row, 'name' | 'deadline' | 'url'>, today: string): boolean {
  const name = l.name.trim();
  if (TEST_NAME.test(name)) return true;
  const unstop = /unstop\.com/.test(l.url ?? '');
  if (unstop && (/\/quiz\//.test(l.url ?? '') || /\btest\b/i.test(name))) return true;
  return unstop && !HANGUL.test(name) && !!l.deadline && days(l.deadline, today) > FAR_DAYS;
}

/** 긁어 온 그림 이모지(💁 같은)를 걷는다 — 자격 인용은 글만 보인다 */
export const plainQuote = (s: string): string => s.replace(/[\p{Extended_Pictographic}️‍]+/gu, '').replace(/\s{2,}/g, ' ').trim();

/** 주최가 없는 쪽을 잇는 보조 열쇠 — 같은 마감 + 이름의 숫자 뼈대(「2027·602」)가 6자 이상 같을 때 */
const digitsKey = (l: Row): string | null => {
  const d = l.name.replace(/\D/g, '');
  return l.deadline && d.length >= 6 ? `${l.deadline}|${d}` : null;
};

/** 같은 대회 중 남길 하나 — 마감이 늦은 쪽, 같으면 원문(조항)이 많은 쪽, 그래도 같으면 앞의 것 */
const better = (a: Row, b: Row): Row => {
  const da = a.deadline ?? '9999', db = b.deadline ?? '9999';
  if (da !== db) return da > db ? a : b;
  return (b.clauses?.length ?? 0) > (a.clauses?.length ?? 0) ? b : a;
};

function collapse<T extends Row>(rows: readonly T[], key: (l: T) => string | null, only?: (g: T[]) => boolean): T[] {
  const groups = new Map<string, T[]>();
  for (const l of rows) { const k = key(l); if (k) (groups.get(k) ?? groups.set(k, []).get(k)!).push(l); }
  const drop = new Set<T>();
  for (const g of groups.values()) {
    if (g.length < 2 || (only && !only(g))) continue;
    const keep = g.reduce((x, y) => better(x, y) as T);
    for (const l of g) if (l !== keep) drop.add(l);
  }
  return rows.filter((l) => !drop.has(l));
}

/** 목록용 정리 — 노이즈 제거 → core contestKey로 같은 대회 하나 → 주최 없는 쪽은 마감+숫자 뼈대로 하나. 원래 순서를 지킨다 */
export function cleanForList<T extends Row>(rows: readonly T[], today: string): T[] {
  const live = rows.filter((l) => !isNoiseListing(l, today));
  const byKey = collapse(live, (l) => contestKey(l.name, l.organizer));
  return collapse(byKey, digitsKey, (g) => g.some((l) => !l.organizer));
}
