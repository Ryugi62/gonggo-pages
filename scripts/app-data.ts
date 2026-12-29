// 빌드 후처리 — SPEC §60 AC-60-3. dist/app-data/catalog.json · g/<slug>.json · dist/status.json (앱이 원격으로 읽는 자료).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readListings } from '../src/adapters/listingWriter.ts';
import { catalogRows, detailDoc, statusDoc, appDataListings } from '../src/application/appData.ts';
import { sureTags, withoutCell } from '../src/domain/eligConfirm.ts';
import { kitFor } from '../src/application/frameBoard.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { withTrack } from '../src/domain/tracks.ts';
import { readMoved } from '../src/adapters/movedFile.ts';
import { shownBodies } from '../src/adapters/bodyStore.ts';
import { withBodyAi } from '../src/domain/clausePreview.ts';
import { withCriteriaLines } from '../src/adapters/criteriaLinesFile.ts';
import { readLending } from '../src/adapters/lendingStore.ts';
import { LISTINGS_PATH, buildDay, buildTime } from '../src/infrastructure/config.ts';

const today = buildDay();
const nowHM = buildTime();
const tracks = readDeadlineTracks();
const kit = existsSync('data/kit.json') ? JSON.parse(readFileSync('data/kit.json', 'utf8')) : null;
const bodies = shownBodies(); // §128 공고 내용에서 읽은 AI 허용도 웹 화면과 같게
const listings = appDataListings(readListings(LISTINGS_PATH).listings.map(withoutCell).map((l) => withTrack(l, tracks.get(l.url), today, nowHM)), kit).map((l) => withBodyAi(l, bodies.get(l.url)?.lines ?? [])); // §70 부문별 마감 · // §64 웹 화면과 같은 AI 금지 반영(data.ts allListings와 같은 kit)
const rows = catalogRows(listings, today, nowHM);

mkdirSync('dist/app-data/g', { recursive: true });
writeFileSync('dist/app-data/catalog.json', JSON.stringify(rows));
writeFileSync('dist/app-data/tracks.json', JSON.stringify(Object.fromEntries(listings.flatMap((l) => (l.tracks?.length ? [[l.slug, l.tracks.map((t) => [t.deadline, t.time ?? null, t.label])]] : []))))); // §70 #1186 저장 목록이 추천 자료 밖 부문 공고의 지금 부문을 안다
writeFileSync('dist/app-data/moved.json', JSON.stringify(Object.fromEntries(Object.entries(readMoved()).map(([a, m]) => [a, m.to])))); // §69 저장한 공고를 남은 쪽으로 옮길 때 읽는다
writeFileSync('dist/app-data/404.json', JSON.stringify({ error: 'not_found' })); // nginx error_page — 없는 공고 404에도 CORS(12/15 앱 검수)
const bySlug = new Map(listings.map((l) => [l.slug, l]));
// 앱 상세도 웹에서 공개한 인용·심사 항목만 사용한다. 목록의 무료 필드는 그대로 둔다.
const prep=existsSync("data/prep.json") ? JSON.parse(readFileSync("data/prep.json","utf8")) : {};
const full=Object.fromEntries(rows.map(r=>[r.slug,withCriteriaLines(kit?.[r.slug])])); // §122 끝까지 이은 인용부터 읽는다. 잘린 인용이 껍데기 글로 걸러진 공고도 이은 글은 싣는다
const quotes=kitFor(full,rows.map(r=>r.slug));
for(const [k,q] of Object.entries(quotes))if(full[k]?.criteriaLines&&q.criteriaQuote)quotes[k]={...q,criteriaLines:full[k].criteriaLines}; // §118 준비 화면이 읽는 나눈 줄
const lend=readLending(listings);
if(findForbidden(JSON.stringify(quotes)).length)throw Error('공개 인용에 금지된 정보가 있습니다');
for (const r of rows) {
  const detail=detailDoc(bySlug.get(r.slug)!);
  const {judging,deliverable}=prep[r.slug]??{};
  const requirements={...(judging?{judging}:{}),...(deliverable?{deliverable}:{})};
  if(findForbidden(JSON.stringify(requirements)).length)throw Error('공개 요건을 확인하세요');
  const doc={...detail,raw:{...detail.raw,tags:sureTags(bySlug.get(r.slug)!),...requirements,...(lend.has(r.slug)?{lending:true}:{}),...(quotes[r.slug]?{kit:quotes[r.slug]}:{})}};   // lending = 빌려 주는 공고(12/26, 초안 편집기·준비 화면 판정)
  writeFileSync(`dist/app-data/g/${r.slug}.json`,JSON.stringify(doc));
}

// 웹이 중복과 종료 공고를 거른 공개 순서를 그대로 제공한다. 이전 앱의 catalog 계약은 유지한다.
const homePool = JSON.parse(readFileSync('dist/start/pool.json', 'utf8')) as unknown[][];
const catalog = new Map(rows.map(row => [row.slug, row]));
const explore = homePool.flatMap(row => {
  const item = catalog.get(String(row[0]));
  if (!item) return []; // 빌드 도중 접수 시각이 지났을 수 있다.
  const tags = Array.isArray(row[15]) ? row[15] : [];
  return [{ ...item, target: tags.join(' · ') || null, ...(Array.isArray(row[16]) ? { facets: row[16] } : {}) }];
});
writeFileSync('dist/app-data/explore.json', JSON.stringify(explore));

const NEW = process.env.NEW_SLUGS_PATH ?? '.cache/new-slugs.json';
const REPORT = process.env.COLLECT_REPORT ?? '.cache/collect-report.json';
const readJson = <T>(p: string, d: T): T => (existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : d);
const fresh = readJson<{ date: string; slugs: string[] }>(NEW, { date: '', slugs: [] });
const openSet = new Set(rows.map((r) => r.slug));
const newSlugs = fresh.date === today ? fresh.slugs.filter((s) => openSet.has(s)) : [];
const channels = readJson(REPORT, {});
const status = statusDoc({ listings, today, now: new Date(), newSlugs, channels, nowHM });
writeFileSync('dist/status.json', JSON.stringify(status) + '\n');
console.log(`app-data: 목록 ${rows.length} · 상세 ${rows.length} · 새 열린 ${newSlugs.length} · 열림 ${listings.filter((l) => isOpen(l, today, nowHM)).length}/${listings.length}`);
