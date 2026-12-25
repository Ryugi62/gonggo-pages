// composition root — SPEC v1.0 준비 틀 재료(data/prep.json). 원천 jsonl은 저장소 밖(운영자 로컬)에만 있다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readSourceRows } from '../src/adapters/jsonlSourceReader.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { buildPrepSources, keepPrep } from '../src/application/prepSources.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { readMoved } from '../src/adapters/movedFile.ts';
import { foldMoved, withMoved } from '../src/application/mergeSame.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';

const source = process.env.OPPS_PATH ?? join(homedir(), 'jarvis/_system/data/opportunities.jsonl');
const moved = readMoved();
const rows = readSourceRows(source), listings = readListings(LISTINGS_PATH).listings, made = buildPrepSources(rows, withMoved(listings, moved));
// SPEC §80 — 손으로 채우거나 고친 칸(재단 자료, 장학 제출물)을 장부가 덮지 않는다. 장부 값으로 다시 읽을 공고는 REDO=주소,주소
const old = existsSync('data/prep.json') ? JSON.parse(readFileSync('data/prep.json', 'utf8')) as typeof made : {}, here = new Set(listings.map((l) => l.slug));
const redo = new Set((process.env.REDO ?? '').split(',').filter(Boolean));
const prep = keepPrep(Object.fromEntries(Object.entries(old).filter(([s]) => here.has(s))), foldMoved(made, moved), redo);
const text = JSON.stringify(prep);
const bad = findForbidden(text);
if (bad.length) { console.error('금지 토큰', bad); process.exit(1); }
writeFileSync('data/prep.json', text + '\n');
const v = Object.values(prep);
console.log(`prep: ${v.length}건 · 평가 문장 ${v.filter((p) => p.judging).length} · 제출물 ${v.filter((p) => p.deliverable).length}`);
