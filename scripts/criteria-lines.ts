// SPEC §116 — 받아 둔 원문(ORIG, 기본 .cache/orig)에서 심사 기준 인용의 줄 자리를 찾아 data/criteria-lines.json에 적는다. 맥에서 export-kit 뒤에 돌린다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { criteriaOnly, markedLines } from '@gonggokok/core';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { criteriaLines } from '../src/domain/criteriaLines.ts';
import { articleRest, criteriaArticle, cutSpans, type Span } from '../src/domain/criteriaSpan.ts';
import { pageText } from './export-kit-lib.ts';
import { CRITERIA_LINES_PATH, readCriteriaLines, type CriteriaLines } from '../src/adapters/criteriaLinesFile.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';
import { findForbidden } from '../src/domain/privacy.ts';

const ORIG = process.env.ORIG ?? '.cache/orig';
const kit = JSON.parse(readFileSync('data/kit.json', 'utf8')) as Record<string, { criteriaQuote: string | null; source: string }>;
// §122 끝이 잘렸거나 엉뚱한 데를 짚은 인용의 진짜 자리 — 원문 주소 → [처음 말, 끝 말]. 사람이 원문을 읽고 적는다
const spans = JSON.parse(readFileSync('data/criteria-span.json', 'utf8')) as Record<string, Span[]>;
const before = readCriteriaLines(), out: CriteriaLines = {};
// 끝난 공고의 상세는 심사 기준을 싣지 않는다 — 줄을 담으면 화면은 그대로인데 고친 날만 바뀐다
const today = buildDay(), open = new Set(readListings(LISTINGS_PATH).listings.filter((l) => l.rolling || (l.deadline ?? '') >= today).map((l) => l.slug));
const lost: string[] = [], cut: string[] = [];
const n = { full: 0, quotes: 0, split: 0, kept: 0, noOriginal: 0, same: 0 };
for (const [slug, k] of Object.entries(kit)) {
  if (!open.has(slug)) continue;
  const q = k.criteriaQuote;
  if (!q) continue;
  n.quotes++;
  const f = join(ORIG, `${createHash('sha1').update(k.source).digest('hex')}.html`), old = before[k.source];
  const raw = existsSync(f) ? readFileSync(f, 'utf8') : null, article = raw && criteriaArticle(raw);
  const rest = raw && !spans[k.source] ? articleRest(q, article ? pageText(article) : null) : null;
  const parts = raw && spans[k.source] ? cutSpans(pageText(raw), spans[k.source]!) : rest ? [{ text: rest, prefix: '' }] : null;
  if (raw && spans[k.source] && !parts) lost.push(slug);
  const full = parts?.map(p => p.prefix + p.text).join(' ');
  if (raw && full && !findForbidden(full).length) {
    if (criteriaOnly(full) !== full) throw Error(`이은 글에 딴 글이 있다: ${slug}`);
    out[k.source] = { q, full, lines: parts!.flatMap(({ text, prefix }) =>
      (criteriaLines(text, raw) ?? markedLines(text)).map((line, i) => i === 0 ? prefix + line : line)) }; n.full++; continue;
  }
  if (full) lost.push(slug);
  if (/…\s*$/.test(criteriaOnly(q)) && !(old?.full && old.q === q)) cut.push(slug);
  const lines = raw ? criteriaLines(criteriaOnly(q), raw) : null; // §121 줄은 딴 글을 뺀 인용으로 나눈다
  if (lines && !findForbidden(lines.join('\n')).length) { out[k.source] = { q, lines }; n.split++; }
  else if (old?.q === q && (old.full || criteriaOnly(q) === q)) { out[k.source] = old; n.kept++; } // 원문이 이 맥에 없어도 전에 나눈 것은 남긴다
  else if (!existsSync(f)) n.noOriginal++; else n.same++;
}
writeFileSync(CRITERIA_LINES_PATH, JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n');
console.log(JSON.stringify(n));
if (lost.length) console.log('짚은 자리를 원문에서 못 찾음(원문이 바뀌었는지 볼 것)', lost);
if (cut.length) console.log('아직 끝이 잘림(data/criteria-span.json에 자리를 적을 것)', cut);
