// SPEC §65 — 원문과 대조해 확인한 마감(data/deadline-fix.jsonl)을 자료에 넣고, 다음에 대조할 공고를 고른다. 순수.
import type { PublicListing } from '../domain/listing.ts';
import { isOpen, quoteDeadlineTime } from '../domain/freshness.ts';

/** closed = 원문이 일찍 닫혔고 끝난 날은 안 적혀 있다(§82, reported null = 상시로 실려 있던 것)
 *  deadline null = 원문이 상시 모집(모음 사이트가 올린 날부터 석 달 뒤 날짜를 자동으로 붙인 것, 12/23) */
export interface DeadlineFix { url: string; reported: string | null; deadline: string | null; quote: string; checkedAt: string; time?: string; closed?: true }

/** reported = 고칠 때 원 사이트가 적어 둔 값. 그 값이 아니면(사이트가 고쳤거나 다음 회차에 주소를 다시 씀) 건드리지 않는다 */
export function applyDeadlineFix(listings: PublicListing[], fixes: ReadonlyMap<string, DeadlineFix>): PublicListing[] {
  if (!fixes.size) return listings;
  return listings.map((l) => {
    const f = fixes.get(l.url);
    if (!f || l.deadline !== f.reported) return l;
    if (f.closed) return { ...l, deadline: null, deadlineTime: null, rolling: false };
    if (f.deadline === null) return { ...l, deadline: null, deadlineTime: null, rolling: true };
    return { ...l, rolling: false, deadline: f.deadline, deadlineTime: f.time ?? quoteDeadlineTime(f.quote.replace(/[[\]]/g, ' '), f.deadline) ?? (f.deadline === f.reported ? l.deadlineTime : null) }; // 날이 바뀌면 옛 날의 시각은 버린다
  });
}

/** 모음 사이트는 시각을 모르면 23:59로 적는다(12/23: 글은 18:00인데 칸은 23:59) — 공고 글에 자정이라고 적힌 근거가 없으면 날짜만 싣는다 */
const FILLS = /^https?:\/\/(?:[^/]+\.)?(?:thinkcontest|linkareer|wevity|contestkorea|all-con|allforyoung|superookie|thinkyou|campuspick)\./;
const CELL = /\d{4}-\d{2}-\d{2} \d{2}:\d{2}\s*~\s*\d{4}-\d{2}-\d{2} \d{2}:\d{2}/g;
const MIDNIGHT = /23\s*:\s*59|24\s*:\s*00|11\s*:\s*59|2[34]\s*시|오후\s*11\s*시|자정/;
export const saysMidnight = (quote: string): boolean => MIDNIGHT.test(quote.replace(CELL, ' '));
export function dropFilledTime(listings: PublicListing[], fixes: ReadonlyMap<string, DeadlineFix>): PublicListing[] {
  return listings.map((l) => {
    if (l.deadlineTime !== '23:59' || !l.deadline || !FILLS.test(l.url)) return l;
    const f = fixes.get(l.url);
    if ((f?.deadline === l.deadline && saysMidnight(f.quote)) || quoteDeadlineTime(l.eligibilityQuote, l.deadline) === '23:59') return l;
    return { ...l, deadlineTime: null };
  });
}

/** 연도를 한 해 뒤로 잘못 적은 공고는 마감이 멀다 — farDays보다 먼 열린 공고만, 새 공고 먼저. seen = 최근에 대조한 주소 */
export function deadlineTargets(fresh: PublicListing[], published: PublicListing[], today: string, farDays: number, seen: ReadonlySet<string>): PublicListing[] {
  const from = new Date(Date.parse(`${today}T00:00:00Z`) + farDays * 86_400_000).toISOString().slice(0, 10);
  const taken = new Set<string>();
  const always = (u: string) => /^https?:\/\/(?:(?:www\.)?(?:wevity|unstop)|[^/]+\.devpost)\.com\//.test(u); // 목록에 신청 마감 날짜가 따로 없던 곳은 가까운 마감도 상세와 대조
  return [...fresh, ...published].filter((l) => !l.rolling && !!l.deadline && (l.deadline >= from || always(l.url)) && isOpen(l, today) && !seen.has(l.url) && !taken.has(l.url) && !!taken.add(l.url));
}

/** 자격 칸에 다른 공고의 제목이 들어온 것(「… 모집 공고 2026.08.10」) — 비워서 다음 회차가 원문으로 다시 채우게 한다(12/22 채점: 5쪽) */
export const isForeignTitle = (q: string | null): boolean => !!q && /(?:공고|계획|모집|안내)\s*20\d{2}\.\d{2}\.\d{2}\s*$/.test(q) && q.length < 120;
export const dropForeignTitle = (listings: PublicListing[]): PublicListing[] => listings.map((l) => (isForeignTitle(l.eligibilityQuote) ? { ...l, eligibilityQuote: null } : l));

/** 기업마당의 열린 목록에 없는 우리 열린 공고 — 일찍 닫혔을 수 있어 원문을 열어 볼 것(§82) */
export const notInList = (listings: PublicListing[], listed: ReadonlySet<string>, today: string): PublicListing[] =>
  listings.filter((l) => { const id = /^https?:\/\/www\.bizinfo\.go\.kr\/.*[?&]pblancId=(PBLN_\d+)/.exec(l.url)?.[1]; return !!id && !listed.has(id) && isOpen(l, today); });
