// 공식 평가항목 판독 전수 측정 — 열린 공고 풀에서 공식 평가항목 수·항목 이름을 JSON으로 낸다(전→후 diff용).
import { writeFileSync, readFileSync } from 'node:fs';
import { buildPrepFrame, hasOfficialCriteria, criteriaConfidence } from '@gonggokok/core';
import { extendKitFromOriginals } from './criteria-originals.ts';
import { buildPool } from '../src/application/startFlow.ts';
import { attachKit } from '../src/application/frameBoard.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';
const kit = JSON.parse(readFileSync('data/kit.json', 'utf8'));
const prep = JSON.parse(readFileSync('data/prep.json', 'utf8'));
const today = buildDay();
const pool0 = attachKit(buildPool(readListings(LISTINGS_PATH).listings, prep as never, today), kit as never);
// 사용법: node scripts/measure-criteria.ts <out.json> [--no-orig]  (--no-orig = 원문 재판독 없이 kit.json 인용 그대로)
const useOrig = !process.argv.includes('--no-orig');
const ext = useOrig ? extendKitFromOriginals(pool0) : { listings: pool0, count: 0, slugs: [] as string[] };
const pool = ext.listings;
const out: Record<string, unknown> = {};
let official = 0;
const reasonCount: Record<string, number> = {};
for (const l of pool) {
  const f = buildPrepFrame(l, today);
  if (f.source === '공식') official++;
  // 내려간 이유 — 평가 문장은 읽히는데(항목 2개 이상) 확신 관문이 막은 것
  const r = f.source === '공식' ? [] : [l.judging, l.kit?.criteriaQuote].filter((t): t is string => !!t && hasOfficialCriteria(t)).flatMap((t) => criteriaConfidence(t).reasons);
  for (const x of new Set(r)) reasonCount[x] = (reasonCount[x] ?? 0) + 1;
  out[l.slug] = { s: f.source, c: f.criteria.map((c) => `${c.name}${c.weight !== null ? `(${c.weight})` : ''}`), ...(r.length ? { r: [...new Set(r)] } : {}), ...(ext.slugs.includes(l.slug) ? { orig: 1 } : {}) };
}
const target = process.argv[2];
if (target) writeFileSync(target, JSON.stringify(out));
console.log(`pool ${pool.length} · 공식 ${official} · 원문 재판독 ${ext.count}건 · 내려간 이유 ${JSON.stringify(reasonCount)}`);
