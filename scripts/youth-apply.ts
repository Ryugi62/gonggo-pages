// SPEC §85 AC-85-10, §105 — 온통청년에서 처음 들어오는 정책의 신청 근거를 원문에서 찾아, 없으면 이번 회차에 싣지 않는다. 싣는 것은 자격 칸을 온통청년 칸에서 옮긴다. 이미 실린 쪽은 건드리지 않는다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { PublicListing, SourceRow } from '../src/domain/listing.ts';
import { pageText, youthId } from './rolling-closed-lib.ts';
import { siteGap } from './site-gap.ts';
import { judgeApply, nearName, NO_WAY, shutTwin, readConfirmed, type ApplyVerdict, type YouthPolicy } from './youth-apply-lib.ts';
import { notYet, readShut, shutOn, stillShut, youthLinks } from './youth-shut-lib.ts';
import { already, placed, sameYouth, youthFields, youthKey } from './youth-fields.ts';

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
const SHUT = 'data/youth-shut.jsonl';
/** 기관 쪽이 이보다 짧으면 껍데기만 받은 것이다(글이 자바스크립트로 뜬다) */
const THIN = 200;
export const NOT_READ = '기관 쪽에서 지금 받는지 확인 못 함';
const bare = (s: string) => s.replace(/\s+/g, '');
/** 온통청년 주소거나, 온통청년에서 모았는데 주관 기관 주소로 적힌 행 */
const fromYouth = (rows: readonly SourceRow[]): Set<string> => new Set(rows.filter((r) => /^(?:www\.)?youthcenter\.go\.kr|^온통청년(?! ?·)/.test(String((r as { source?: unknown }).source ?? ''))).map((r) => (r.url ?? '').trim()));

/** 온통청년 주소로 들어온 새 정책의 공고 내용(원문 주소 → 줄). export.ts가 data/body.jsonl에 넣는다 */
export const youthLines = new Map<string, string[]>();

/** 근거를 못 찾은 정책은 고친 날이 그대로면 14일 동안 기관 쪽을 다시 열지 않는다(하루 700개 가까이를 날마다 묻지 않게) */
export type Seen = Record<string, { mod: string; at: string; kind: ApplyVerdict['kind']; quote: string }>;
export const SEEN = 'data/youth-seen.json';
export const stillKnown = (s: Seen[string] | undefined, mod: string, today: string): boolean => !!s && s.kind !== 'open' && s.mod === mod && (Date.parse(today) - Date.parse(s.at)) / 86_400_000 < 14;

/** 같은 사이트는 한 줄로 서서 묻고, 정해 둔 시간을 넘기면 못 읽은 것으로 둔다 */
function inLine(page: YouthReader['page'], budgetMs: number): YouthReader['page'] {
  const until = Date.now() + budgetMs, turn = new Map<string, Promise<unknown>>(), got = new Map<string, Promise<string | null>>(), down = new Map<string, number>();
  return (url) => {
    const old = got.get(url);
    if (old) return old;
    const host = new URL(url).host, job = (turn.get(host) ?? Promise.resolve()).then(async () => {
      if (Date.now() > until || (down.get(host) ?? 0) >= 2) return null;
      const t = await page(url);
      if (t === null) down.set(host, (down.get(host) ?? 0) + 1);
      await new Promise((r) => setTimeout(r, page === webReader.page ? siteGap(url) : 0));
      return t;
    });
    turn.set(host, job); got.set(url, job);
    return job;
  };
}

/** 새로 들어온 온통청년 정책 가운데 신청 근거가 있는 것만 남긴다. 목록을 못 읽으면 새 정책은 모두 다음 회차로 미룬다 */
export async function dropNoApply(fresh: PublicListing[], prev: readonly PublicListing[], rows: readonly SourceRow[], today: string, reader: YouthReader = webReader, seenPath: string | null = null): Promise<PublicListing[]> {
  const had = new Set(prev.flatMap((l) => [l.url, youthId(l.url) ?? l.url])), youth = fromYouth(rows);
  const news = fresh.filter((l) => (youthId(l.url) || (l.rolling && youth.has(l.url))) && !had.has(l.url) && !had.has(youthId(l.url) ?? l.url));
  // 이미 실린 정책이 다른 꼴의 주소(?isNew=N)로 또 들어온 것 — 옛 쪽의 주소로 읽어 한 쪽으로 둔다
  const page0 = new Map(prev.flatMap((l) => (youthId(l.url) ? [[youthId(l.url)!, l] as const] : []))), at = new Set(prev.map((l) => l.url));
  const same = (l: PublicListing): PublicListing => { const o = at.has(l.url) ? undefined : page0.get(youthId(l.url) ?? ''); return o ? { ...l, url: o.url, slug: o.slug } : l; };
  if (!news.length) return fresh.map(same);
  let list: YouthPolicy[] = [];
  try { list = placed(await reader.policies()); } catch { /* 아래에서 알린다 */ }
  if (!list.length) console.log('::warning::온통청년 정책 목록을 못 읽음 — 새 온통청년 정책은 다음 회차에 봐요');
  const sure = existsSync(CONFIRMED) ? readConfirmed(readFileSync(CONFIRMED, 'utf8'), today) : new Map();
  const closed = existsSync(SHUT) ? readShut(readFileSync(SHUT, 'utf8')) : new Map();
  const seen: Seen = seenPath && existsSync(seenPath) ? JSON.parse(readFileSync(seenPath, 'utf8')) : {}, next: Seen = {};
  const byId = new Map(list.map((p) => [p.DOCID, p])), page = inLine(reader.page, Number(process.env.YOUTH_BUDGET_S ?? '240') * 1000);
  const uses = new Map<string, number>(); // 여러 정책이 가리키는 쪽에는 남의 신청 방법이 섞여 있다
  for (const p of list) for (const { url: u } of youthLinks(p)) uses.set(u, (uses.get(u) ?? 0) + 1);
  const found = await Promise.all(news.map(async (l) => {
    const id = youthId(l.url), p = id ? byId.get(id) : list.find((x) => bare(x.PLCY_NM ?? '') === bare(l.name)), ok = sure.get(id ?? p?.DOCID ?? '');
    const no = closed.get(id ?? p?.DOCID ?? ''), from = p ? notYet(p, today) : null;
    if (p && stillShut(no, p.LAST_MDFCN_DT ?? '', today)) return { l, p, v: { kind: no!.kind, quote: no!.quote } as ApplyVerdict };
    if (from) return { l, p, v: { kind: 'later', quote: from } as ApplyVerdict };
    if (ok || !p) return { l, p, v: (ok ? { kind: 'open', quote: ok.quote } : { kind: 'unknown', quote: '온통청년 목록에 없음' }) as ApplyVerdict };
    const mod = p.LAST_MDFCN_DT ?? '', old = seen[p.DOCID!];
    let v = judgeApply(p, [], today), missed = false;
    // 정책 글로 못 싣는다고 갈린 것은 기관 쪽을 열지 않는다. 신청하는 곳이 적힌 것도 기관 쪽에서 끝났는지 본다(AC-105-10)
    if (v.kind === 'open' || (v.kind === 'unknown' && v.quote === NO_WAY)) {
      if (stillKnown(old, mod, today)) { next[p.DOCID!] = old!; return { l, p, v: { kind: old!.kind, quote: old!.quote } as ApplyVerdict }; }
      const name = p.PLCY_NM ?? '', links = await Promise.all(youthLinks(p).map(async (k) => ({ ...k, many: uses.get(k.url)! > 1, t: await page(k.url) }))), inner = links.filter((k) => !k.home);
      missed = links.some((k) => k.t === null);
      const said = v.kind === 'open';
      if (!said) v = judgeApply(p, inner.map((k) => (k.t !== null && k.many ? nearName(k.t, name) : k.t)), today);
      if (v.kind === 'open') {
        const shut = links.map((k) => (k.t === null ? null : shutOn(k.t, name, today, k.home || k.many))).find(Boolean);
        // 안쪽 쪽을 하나도 못 읽었으면 지금 받는지 모른다. 사람이 확인하면 data/youth-apply.jsonl에 적는다
        if (shut) v = { kind: 'ended', quote: shut };
        else if (said && !inner.some((k) => (k.t?.length ?? 0) >= THIN)) v = { kind: 'unknown', quote: NOT_READ };
      }
      if (v.kind !== 'open' && !missed) next[p.DOCID!] = { mod, at: today, kind: v.kind, quote: v.quote };
    }
    const twin = v.kind === 'open' ? shutTwin(p, list) : null;
    return { l, p, v: twin ? { kind: 'ended', quote: twin } as ApplyVerdict : v };
  }));
  // 같은 정책을 두 번 올린 것: 이미 실린 것과 같으면 새것을, 새것끼리면 먼저 고친 것을 뺀다
  const open = found.filter((x) => x.v.kind === 'open' && x.p && youthId(x.l.url)).map((x) => x.p!), twice = sameYouth(open);
  const live = prev.filter((l) => l.rolling || (l.deadline ?? '') >= today).flatMap((l) => byId.get(youthId(l.url) ?? '') ?? []), shown = new Set(live.map(youthKey));
  // 회차마다 새로 들어온 것만 보면, 앞 회차에서 겹쳐서 뺀 정책이 짝이 실린 뒤에 되살아난다. 이미 실린 것과도 같은 눈으로 견준다(AC-105-16)
  for (const p of open) if (live.some((o) => sameYouth([o, p]).size)) twice.add(p.DOCID!);
  const elsewhere = prev.filter((l) => !youthId(l.url) && (l.rolling || (l.deadline ?? '') >= today));
  const out = new Set<PublicListing>(), put = new Map<PublicListing, PublicListing>(), count: Record<string, number> = {};
  for (const { l, p, v } of found) {
    const dup = v.kind === 'open' && !!p && !!youthId(l.url) && (twice.has(p.DOCID!) || shown.has(youthKey(p)) || elsewhere.some((o) => already(p, o))), kind = dup ? 'same' : v.kind;
    count[kind] = (count[kind] ?? 0) + 1;
    if (kind !== 'open') out.add(l);
    else if (p && youthId(l.url)) {
      const { lines, ...cells } = youthFields(p);
      put.set(l, { ...l, ...cells });
      youthLines.set(l.url, lines);
    }
    console.log(`온통청년 새 정책 · ${kind === 'open' ? '실음' : '안 실음'}(${kind}) · ${l.name} · 「${v.quote}」 · ${l.url}`);
  }
  console.log('온통청년 새 정책 합계', count);
  if (seenPath && list.length) writeFileSync(seenPath, `${JSON.stringify(Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1))), null, 0).replace(/\},/g, '},\n')}\n`);
  return fresh.filter((l) => !out.has(l)).map((l) => put.get(l) ?? same(l));
}
