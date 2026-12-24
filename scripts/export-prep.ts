// composition root — SPEC v1.0 준비 틀 재료(data/prep.json). 원천 jsonl은 저장소 밖(운영자 로컬)에만 있다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readSourceRows } from '../src/adapters/jsonlSourceReader.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { buildPrepSources } from '../src/application/prepSources.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { readMoved } from '../src/adapters/movedFile.ts';
import { foldMoved, withMoved } from '../src/application/mergeSame.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';

const source = process.env.OPPS_PATH ?? join(homedir(), 'jarvis/_system/data/opportunities.jsonl');
const moved = readMoved();
const rows = readSourceRows(source), listings = readListings(LISTINGS_PATH).listings, made = buildPrepSources(rows, withMoved(listings, moved));
// 원천에 없는 공고(재단 자료에서 손으로 넣은 것)의 준비 자료는 앞 것을 남긴다 — 안 그러면 다음 내보내기가 지운다(12/24 생계지원금 제출 서류)
const inSource = new Set(rows.map((r) => r.url)), old = existsSync('data/prep.json') ? JSON.parse(readFileSync('data/prep.json', 'utf8')) as typeof made : {};
for (const l of listings) if (!made[l.slug] && !inSource.has(l.url) && old[l.slug]) made[l.slug] = old[l.slug]!;
// 원천이 제출물을 못 읽은 공고도 원문에서 채워 둔 제출물을 남긴다 — 장학금은 이 칸으로 초안을 만들지 정한다(§77)
for (const l of listings) { const kept = old[l.slug]?.deliverable; if (kept && !made[l.slug]?.deliverable) made[l.slug] = { judging: made[l.slug]?.judging ?? null, deliverable: kept }; }
const prep = foldMoved(made, moved);
const text = JSON.stringify(prep);
const bad = findForbidden(text);
if (bad.length) { console.error('금지 토큰', bad); process.exit(1); }
writeFileSync('data/prep.json', text + '\n');
const v = Object.values(prep);
console.log(`prep: ${v.length}건 · 평가 문장 ${v.filter((p) => p.judging).length} · 제출물 ${v.filter((p) => p.deliverable).length}`);
