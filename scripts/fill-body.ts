// SPEC §66 — 열린 공고의 원문에서 공고 내용을 옮겨 data/body.jsonl에 쓴다. 받아 둔 원문(.cache)이 있으면 그것부터, 없으면 사이트마다 1초 1건.
// 매일 회차가 병합 뒤에 부른다(BUDGET_S로 시간 제한, 남은 건 다음 날). 끝난 공고의 글은 지워 파일이 커지지 않게 한다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { bodyHost, bodyLines, englishLimit, englishWho, narrowLine, whoSaid } from '../src/domain/bodyExtract.ts';
import { fillFetchUrl, fillSiteOf } from '../src/domain/fillExtract.ts';
import { isClosed } from '../src/domain/freshness.ts';
import { readBodies, writeBodies } from '../src/adapters/bodyStore.ts';
import { keptBodies } from './fill-body-lib.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';
import { siteGap } from './site-gap.ts';
import { webReader } from './youth-apply.ts';
import { placed, youthBodies } from './youth-fields.ts';
import { youthId } from './rolling-closed-lib.ts';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const today = process.env.TODAY ?? todayKst();
const budgetMs = Number(process.env.BUDGET_S ?? '0') * 1000;
const RETRY_DAYS = 14; // 옮길 글이 없던 공고를 다시 보는 간격
const started = Date.now();
const left = () => !budgetMs || Date.now() - started < budgetMs;
const again = new Date(Date.parse(`${today}T00:00:00Z`) - RETRY_DAYS * 86_400_000).toISOString().slice(0, 10);
const file = (dir: string, url: string) => join('.cache', dir, `${createHash('sha1').update(url).digest('hex')}.html`);

const all = readListings(LISTINGS_PATH).listings;
const open = all.filter((l) => !isClosed(l, today) && bodyHost(l.url));
const have = new Map([...readBodies()].filter(([url, r]) => !process.env.REDO || r.hand || !bodyHost(url))); // REDO=1 옮기는 규칙이 바뀌면 받아 둔 원문으로 전부 다시(자동으로 못 읽는 사이트의 글은 남긴다)
const rows = new Map(keptBodies(all, have, today, again).map((r) => [r.url, r]));
const stat = { kept: rows.size, cache: 0, fetched: 0, none: 0, fail: 0, left: 0 };
const put = (l: (typeof open)[number], lines: string[] | null, raw: string) => {
  const unstop = /unstop\.com/.test(l.url), said = whoSaid(l.url, raw), who = unstop ? englishWho(l.url, raw, said) : said, limit = unstop ? englishLimit(l.url, raw) : null, narrow = narrowLine(l.url, raw);
  rows.set(l.url, { url: l.url, lines: lines ?? [], at: today, ...(who.length ? { who } : {}), ...(limit ? { limit } : {}), ...(narrow ? { narrow } : {}) });
  if (!lines) stat.none++;
};

const todo = new Map<string, typeof open>();
for (const l of open) {
  if (rows.has(l.url)) continue;
  const got = ['orig', 'deadline', 'fill'].map((d) => file(d, l.url)).filter(existsSync).map((f) => readFileSync(f, 'utf8')).map((raw) => ({ raw, lines: bodyLines(l.url, l.name, raw, l.deadline) })).find((x) => x.lines);
  if (got) { put(l, got.lines, got.raw); stat.cache++; } else { const h = bodyHost(l.url)!; todo.set(h, [...(todo.get(h) ?? []), l]); }
}
mkdirSync('.cache/fill', { recursive: true });
await Promise.all([...todo].map(async ([, ls]) => {
  let streak = 0;
  for (const [i, l] of ls.entries()) {
    if (!left() || streak >= 5) { stat.left += ls.length - i; break; }
    const at = Date.now();
    try {
      const site = fillSiteOf(l.url);
      const res = await fetch((site && fillFetchUrl(site, l.url)) || l.url, { headers: { 'user-agent': UA, 'accept-language': 'ko,en;q=0.8', ...(site === 'unstop' ? { accept: 'application/json' } : {}) }, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw Error(String(res.status));
      const raw = await res.text();
      writeFileSync(file('fill', l.url), raw);
      const lines = bodyLines(l.url, l.name, raw, l.deadline);
      put(l, lines, raw); if (lines) stat.fetched++;
      streak = 0;
    } catch { stat.fail++; streak++; }
    await new Promise((r) => setTimeout(r, Math.max(0, siteGap(l.url) - (Date.now() - at))));
  }
}));
// §115 온통청년 상세는 글을 나중에 그려 쪽에서 못 읽는다. 내용이 빈 정책이 있을 때만 정책 목록을 한 번 받아 채운다
const bare = all.filter((l) => youthId(l.url) && !isClosed(l, today) && !rows.get(l.url)?.lines.length).map((l) => l.url);
if (bare.length) {
  try {
    const got = youthBodies(bare, placed(await webReader.policies()), (u) => youthId(u) ?? null);
    for (const [url, lines] of got) rows.set(url, { url, lines, at: today });
    console.log(`온통청년 내용 채움 ${got.size}/${bare.length}`);
  } catch { console.log('::warning::온통청년 정책 목록을 못 읽음 — 빈 내용은 다음 회차에'); }
}
writeBodies(rows.values());
console.log(`공고 내용: 열린 ${open.length} · 있음 ${[...rows.values()].filter((r) => r.lines.length).length}`, stat);
