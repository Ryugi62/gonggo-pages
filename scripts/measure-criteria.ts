// 공식 평가항목 판독 전수 측정 — 열린 공고 풀에서 공식 평가항목 수·항목 이름을 JSON으로 낸다(전→후 diff용).
import { writeFileSync, readFileSync } from 'node:fs';
import { buildPrepFrame } from '@gonggokok/core';
import { buildPool } from '../src/application/startFlow.ts';
import { attachKit } from '../src/application/frameBoard.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';
const kit = JSON.parse(readFileSync('data/kit.json', 'utf8'));
const prep = JSON.parse(readFileSync('data/prep.json', 'utf8'));
const today = buildDay();
const pool = attachKit(buildPool(readListings(LISTINGS_PATH).listings, prep as never, today), kit as never);
const out: Record<string, unknown> = {};
let official = 0;
for (const l of pool) {
  const f = buildPrepFrame(l, today);
  if (f.source === '공식') official++;
  out[l.slug] = { s: f.source, c: f.criteria.map((c) => `${c.name}${c.weight !== null ? `(${c.weight})` : ''}`) };
}
const target = process.argv[2];
if (target) writeFileSync(target, JSON.stringify(out));
console.log(`pool ${pool.length} · 공식 ${official}`);
