// SPEC §85 AC-85-10 — 온통청년에서 처음 들어오는 상시 정책의 신청 근거를 원문에서 찾아, 없으면 이번 회차에 싣지 않는다. 이미 실린 쪽은 건드리지 않는다.
import { existsSync, readFileSync } from 'node:fs';
import type { PublicListing, SourceRow } from '../src/domain/listing.ts';
import { pageText, youthId, youthPages } from './rolling-closed-lib.ts';
import { judgeApply, readConfirmed, type ApplyVerdict, type YouthPolicy } from './youth-apply-lib.ts';

export type YouthReader = { policies: () => Promise<YouthPolicy[]>; page: (url: string) => Promise<string | null> };
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0 Safari/537.36';
export const webReader: YouthReader = {
  policies: async () => {
    const r = await fetch('https://www.youthcenter.go.kr/pubot/search/portalPolicySearch', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': UA }, body: JSON.stringify({ query: '', pageNum: 1, listCount: 10000, searchFields: 'all', sortFields: '' }), signal: AbortSignal.timeout(60_000) });
    return ((await r.json()) as { searchResult?: { youthpolicy?: YouthPolicy[] } }).searchResult?.youthpolicy ?? [];
  },
  page: async (url) => {
    try { const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20_000) }); return r.ok ? pageText(await r.text()) : null; } catch { return null; }
  },
};

const CONFIRMED = 'data/youth-apply.jsonl';
const bare = (s: string) => s.replace(/\s+/g, '');
/** 온통청년 주소거나, 온통청년에서 모았는데 주관 기관 주소로 적힌 행 */
const fromYouth = (rows: readonly SourceRow[]): Set<string> => new Set(rows.filter((r) => /^(?:www\.)?youthcenter\.go\.kr|^온통청년(?! ?·)/.test(String((r as { source?: unknown }).source ?? ''))).map((r) => (r.url ?? '').trim()));

/** 새로 들어온 온통청년 상시 정책 가운데 신청 근거가 있는 것만 남긴다. 목록을 못 읽으면 새 정책은 모두 다음 회차로 미룬다 */
export async function dropNoApply(fresh: PublicListing[], prev: readonly PublicListing[], rows: readonly SourceRow[], today: string, reader: YouthReader = webReader): Promise<PublicListing[]> {
  const had = new Set(prev.flatMap((l) => [l.url, youthId(l.url) ?? l.url])), youth = fromYouth(rows);
  const news = fresh.filter((l) => l.rolling && (youthId(l.url) || youth.has(l.url)) && !had.has(l.url) && !had.has(youthId(l.url) ?? l.url));
  if (!news.length) return fresh;
  let list: YouthPolicy[] = [];
  try { list = await reader.policies(); } catch { /* 아래에서 알린다 */ }
  if (!list.length) console.log('::warning::온통청년 정책 목록을 못 읽음 — 새 온통청년 정책은 다음 회차에 봐요');
  const sure = existsSync(CONFIRMED) ? readConfirmed(readFileSync(CONFIRMED, 'utf8'), today) : new Map();
  const out = new Set<PublicListing>();
  for (const l of news) {
    const id = youthId(l.url), p = list.find((x) => (id ? x.DOCID === id : bare(x.PLCY_NM ?? '') === bare(l.name))), ok = sure.get(id ?? p?.DOCID ?? '');
    const v: ApplyVerdict = ok ? { kind: 'open', quote: ok.quote } : p ? judgeApply(p, await Promise.all(youthPages(p).map(reader.page)), today) : { kind: 'unknown', quote: '온통청년 목록에 없음' };
    if (v.kind !== 'open') out.add(l);
    console.log(`온통청년 새 정책 · ${v.kind === 'open' ? '실음' : '안 실음'}(${v.kind}) · ${l.name} · 「${v.quote}」 · ${l.url}`);
  }
  return fresh.filter((l) => !out.has(l));
}
