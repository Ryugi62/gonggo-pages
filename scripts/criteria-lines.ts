// SPEC §116 — 받아 둔 원문(ORIG, 기본 .cache/orig)에서 심사 기준 인용의 줄 자리를 찾아 data/criteria-lines.json에 적는다. 맥에서 export-kit 뒤에 돌린다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { criteriaOnly } from '@gonggokok/core';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { criteriaLines } from '../src/domain/criteriaLines.ts';
import { CRITERIA_LINES_PATH, readCriteriaLines, type CriteriaLines } from '../src/adapters/criteriaLinesFile.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';
import { findForbidden } from '../src/domain/privacy.ts';

const ORIG = process.env.ORIG ?? '.cache/orig';
const kit = JSON.parse(readFileSync('data/kit.json', 'utf8')) as Record<string, { criteriaQuote: string | null; source: string }>;
const before = readCriteriaLines(), out: CriteriaLines = {};
// 끝난 공고의 상세는 심사 기준을 싣지 않는다 — 줄을 담으면 화면은 그대로인데 고친 날만 바뀐다
const today = buildDay(), open = new Set(readListings(LISTINGS_PATH).listings.filter((l) => l.rolling || (l.deadline ?? '') >= today).map((l) => l.slug));
const n = { quotes: 0, split: 0, kept: 0, noOriginal: 0, same: 0 };
for (const [slug, k] of Object.entries(kit)) {
  if (!open.has(slug)) continue;
  const q = k.criteriaQuote;
  if (!q) continue;
  n.quotes++;
  const f = join(ORIG, `${createHash('sha1').update(k.source).digest('hex')}.html`), old = before[k.source];
  const lines = existsSync(f) ? criteriaLines(criteriaOnly(q), readFileSync(f, 'utf8')) : null; // §121 줄은 딴 글을 뺀 인용으로 나눈다
  if (lines && !findForbidden(lines.join('\n')).length) { out[k.source] = { q, lines }; n.split++; }
  else if (old?.q === q && criteriaOnly(q) === q) { out[k.source] = old; n.kept++; } // 원문이 이 맥에 없어도 전에 나눈 것은 남긴다
  else if (!existsSync(f)) n.noOriginal++; else n.same++;
}
writeFileSync(CRITERIA_LINES_PATH, JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n');
console.log(JSON.stringify(n));
