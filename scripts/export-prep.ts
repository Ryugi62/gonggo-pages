// composition root — SPEC v1.0 준비 틀 재료(data/prep.json). 원천 jsonl은 저장소 밖(운영자 로컬)에만 있다.
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readSourceRows } from '../src/adapters/jsonlSourceReader.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { buildPrepSources } from '../src/application/prepSources.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';

const source = process.env.OPPS_PATH ?? join(homedir(), 'jarvis/_system/data/opportunities.jsonl');
const prep = buildPrepSources(readSourceRows(source), readListings(LISTINGS_PATH).listings);
const text = JSON.stringify(prep);
const bad = findForbidden(text);
if (bad.length) { console.error('금지 토큰', bad); process.exit(1); }
writeFileSync('data/prep.json', text + '\n');
const v = Object.values(prep);
console.log(`prep: ${v.length}건 · 평가 문장 ${v.filter((p) => p.judging).length} · 제출물 ${v.filter((p) => p.deliverable).length}`);
