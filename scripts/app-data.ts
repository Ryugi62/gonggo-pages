// 빌드 후처리 — SPEC §60 AC-60-3. dist/app-data/catalog.json · g/<slug>.json · dist/status.json (앱이 원격으로 읽는 자료).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readListings } from '../src/adapters/listingWriter.ts';
import { catalogRows, detailDoc, statusDoc } from '../src/application/appData.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { LISTINGS_PATH, buildDay, buildTime } from '../src/infrastructure/config.ts';

const today = buildDay();
const nowHM = buildTime();
const { listings } = readListings(LISTINGS_PATH);
const rows = catalogRows(listings, today, nowHM);

mkdirSync('dist/app-data/g', { recursive: true });
writeFileSync('dist/app-data/catalog.json', JSON.stringify(rows));
writeFileSync('dist/app-data/404.json', JSON.stringify({ error: 'not_found' })); // nginx error_page — 없는 공고 404에도 CORS(12/15 앱 검수)
const bySlug = new Map(listings.map((l) => [l.slug, l]));
for (const r of rows) writeFileSync(`dist/app-data/g/${r.slug}.json`, JSON.stringify(detailDoc(bySlug.get(r.slug)!)));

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
