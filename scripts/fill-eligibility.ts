// SPEC §27 — 원문 받기(일회성 수집 도구, 빌드·런타임 아님). 자격 인용이 없는 공개 후보 중 4곳 url의 마크업을 받아 보강 인용을 data/fill.jsonl에 쓴다.
// 원문 전문은 .cache/fill/(gitignore)에만 둔다. 사이트당 1초 1건, 실패는 건너뛰고 센다. 매일 공급(§60)이 수집 뒤에 부른다(BUDGET_S로 시간 제한).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { exportPublicListings } from '../src/application/exportPublicListings.ts';
import { readSourceRows } from '../src/adapters/jsonlSourceReader.ts';
import { extractFillQuote, fillFetchUrl, fillSiteOf, isFillAnswer, type FillSite } from '../src/domain/fillExtract.ts';
import { sanitizeQuote } from '../src/domain/extract.ts';
import { fillTargets } from '../src/application/fillTargets.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';
import { siteGap } from './site-gap.ts';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const FILL = 'data/fill.jsonl';
const CACHE = '.cache/fill';
const source = process.env.OPPS_PATH ?? join(homedir(), 'jarvis/_system/data/opportunities.jsonl');
const today = process.env.TODAY ?? todayKst();
const limit = Number(process.env.LIMIT ?? '100000');
const onlySites = process.env.SITES ? new Set(process.env.SITES.split(',')) : null;

const budgetMs = Number(process.env.BUDGET_S ?? '0') * 1000; // 0 = 끝까지. 매일 공급은 시간을 정해 두고 남은 건 다음 날 이어서 받는다
const started = Date.now();
const timeLeft = () => !budgetMs || Date.now() - started < budgetMs;

mkdirSync(CACHE, { recursive: true });
// 칸이 없다고 확인한 주소는 14일 동안 다시 묻지 않는다(받기 실패는 다음 회차에 다시)
const MISS = 'data/fill-miss.json';
const recent = new Date(Date.parse(`${today}T00:00:00Z`) - 14 * 86_400_000).toISOString().slice(0, 10);
const miss: Record<string, string> = Object.fromEntries(Object.entries<string>(existsSync(MISS) ? JSON.parse(readFileSync(MISS, 'utf8')) : {}).filter(([, d]) => d > recent));
const skip = new Set(Object.keys(miss));
if (existsSync(FILL)) for (const l of readFileSync(FILL, 'utf8').split('\n')) if (l.trim()) skip.add(JSON.parse(l).url);

// 대상 = 이번에 모은 공고 + 이미 공개한 열린 공고 중 자격 칸이 빈 6곳(SPEC §27·§40·§41·§60). SITES=unstop처럼 좁힐 수 있다
const published = existsSync(LISTINGS_PATH) ? readListings(LISTINGS_PATH).listings : [];
const fresh = existsSync(source) ? exportPublicListings(readSourceRows(source), today).listings : [];
const targets = fillTargets(fresh, published, today, skip)
  .filter((l) => !onlySites || onlySites.has(fillSiteOf(l.url)!))
  .slice(0, limit);
console.log(`대상 ${targets.length}건`);

const stat: Record<string, { target: number; filled: number; noQuote: number; fail: number; left: number }> = {};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function one(site: FillSite, url: string): Promise<'filled' | 'noQuote' | 'fail'> {
  const cacheFile = join(CACHE, `${createHash('sha1').update(url).digest('hex')}.html`);
  let html: string | null = existsSync(cacheFile) ? readFileSync(cacheFile, 'utf8') : null;
  if (html == null) {
    const fetchUrl = fillFetchUrl(site, url);
    if (!fetchUrl) return 'noQuote';
    const at = Date.now();
    try {
      const res = await fetch(fetchUrl, { headers: { 'user-agent': UA, 'accept-language': 'ko,en;q=0.8', ...(site === 'unstop' ? { accept: 'application/json' } : {}) }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (!res.ok) return 'fail';
      html = await res.text();
      writeFileSync(cacheFile, html);
    } catch { return 'fail'; } finally { await sleep(Math.max(0, siteGap(url) - (Date.now() - at))); }
  }
  const raw = extractFillQuote(site, html);
  const quote = raw ? sanitizeQuote(raw) : null;
  if (!quote || !isFillAnswer(site, quote)) return 'noQuote';
  appendFileSync(FILL, `${JSON.stringify({ url, quote, site, fetchedAt: new Date().toISOString() })}\n`);
  return 'filled';
}

// 사이트끼리는 동시에, 한 사이트 안에서는 1초 1건. 연속 10번 실패한 사이트는 이번 회차에 그만 두드린다
const bySite = new Map<FillSite, string[]>();
for (const t of targets) { const s = fillSiteOf(t.url)!; bySite.set(s, [...(bySite.get(s) ?? []), t.url]); }
await Promise.all([...bySite].map(async ([site, urls]) => {
  const s = (stat[site] = { target: urls.length, filled: 0, noQuote: 0, fail: 0, left: 0 });
  let streak = 0;
  for (const [i, url] of urls.entries()) {
    if (!timeLeft() || streak >= 10) { s.left = urls.length - i; break; }
    const r = await one(site, url);
    s[r]++;
    streak = r === 'fail' ? streak + 1 : 0;
    if (r === 'noQuote') miss[url] = today;
  }
}));
writeFileSync(MISS, `${JSON.stringify(miss, null, 0)}\n`);
console.log('사이트별', stat);
console.log('합계 채움', Object.values(stat).reduce((a, x) => a + x.filled, 0), '/ 대상', Object.values(stat).reduce((a, x) => a + x.target, 0));
