// SPEC §76 — astro build 뒤: 지금 나가 있는 판의 dist/page-dates.json과 견줘, 바뀐 쪽만 고친 날을 지금으로 적는다.
// 앞 판 표는 실제 주소에서 읽어 .cache/page-dates-live.json에 둔다(색인 알림이 같은 것과 견준다).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readListings } from '../src/adapters/listingWriter.ts';
import { shownBodies } from '../src/adapters/bodyStore.ts';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { withCriteriaLines } from '../src/adapters/criteriaLinesFile.ts';
import { detailContent, listContent, setDateModified, setLastmod, stampPages, type PageDates } from '../src/application/pageDates.ts';
import { sitemapUrls } from '../src/application/indexNow.ts';
import { CANONICAL_ORIGIN, LISTINGS_PATH, buildDay, buildTime } from '../src/infrastructure/config.ts';

const LIVE = '.cache/page-dates-live.json';
async function livePageDates(): Promise<PageDates> {
  let why = '';
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${CANONICAL_ORIGIN}/page-dates.json`, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
      if (r.ok) { const d = await r.json() as PageDates; mkdirSync('.cache', { recursive: true }); writeFileSync(LIVE, JSON.stringify(d)); return d; }
      why = `응답 ${r.status}`;
      if (r.status === 404) break;
    } catch (e) { why = String(e); }
    await new Promise((ok) => setTimeout(ok, 2000 * (i + 1)));
  }
  if (existsSync(LIVE)) { console.log(`::warning::실제 주소의 고친 날 표를 못 읽어(${why}) 지난번에 받은 것과 견줘요`); return JSON.parse(readFileSync(LIVE, 'utf8')); }
  if (why === '응답 404') { console.log('::warning::실제 주소에 고친 날 표가 없어요 — 모든 쪽을 지금 바뀐 것으로 적어요'); return {}; }
  throw new Error(`고친 날 표를 못 읽었어요(${why}) — 이대로 올리면 모든 쪽이 오늘 바뀐 것이 돼요`);
}

const today = buildDay(), nowHM = buildTime();
const json = (p: string) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {});
const kit = json('data/kit.json'), prepFile = json('data/prep.json'), prep = prepFile.items ?? prepFile;
const bodies = shownBodies(), tracks = readDeadlineTracks();
const detail = new Map(readListings(LISTINGS_PATH).listings.map((l) => [l.slug, detailContent(l, { lines: bodies.get(l.url)?.lines ?? [], kit: withCriteriaLines(kit[l.slug]), prep: prep[l.slug], tracks: tracks.get(l.url) }, today, nowHM)]));

const contents: Record<string, string> = {};
for (const [slug, c] of detail) contents[`/g/${slug}/`] = c;
const xml = readFileSync('dist/sitemap.xml', 'utf8');
for (const u of sitemapUrls(xml)) {
  const path = new URL(u).pathname;
  if (!(path in contents)) contents[path] = listContent(readFileSync(`dist${path}index.html`, 'utf8'), (s) => detail.get(s) ?? '');
}
const prev = await livePageDates(), now = `${today}T${nowHM}:00+09:00`;
const dates = stampPages(contents, prev, now, (s) => createHash('sha256').update(s).digest('hex').slice(0, 12));
writeFileSync('dist/page-dates.json', JSON.stringify(dates));
writeFileSync('dist/sitemap.xml', setLastmod(xml, dates));
for (const path of Object.keys(dates)) {
  const f = `dist${path}index.html`;
  if (!existsSync(f)) continue;
  const html = readFileSync(f, 'utf8'), out = setDateModified(html, dates[path][1]);
  if (out !== html) writeFileSync(f, out);
}
const inMap = sitemapUrls(xml).map((u) => new URL(u).pathname);
console.log(`고친 날: 사이트맵 ${inMap.length}쪽 가운데 이번에 바뀐 것 ${inMap.filter((p) => dates[p][1] === now).length}쪽 · 서로 다른 날 ${new Set(inMap.map((p) => dates[p][1].slice(0, 10))).size}일`);
