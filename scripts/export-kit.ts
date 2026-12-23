// composition root — 빈칸 1(12/02) 채점표 재료 data/kit.json. 원문(.cache/orig, 저장소 밖 수집물) → core extractKit → 공개 인용만.
// 원문에 없는 칸은 쓰지 않는다(화면이 「원문에 없음」·「공개 안 됨」). 개인정보·금지 토큰 검사 통과분만 싣는다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { extractKit, aiBanQuote, contestKey, type KitQuotes } from '@gonggokok/core';
import { pageText, ruleText } from './export-kit-lib.ts';
import { readBodies } from '../src/adapters/bodyStore.ts';
import { sanitizeQuote } from '../src/domain/extract.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { readMoved } from '../src/adapters/movedFile.ts';
import { foldMoved, withMoved } from '../src/application/mergeSame.ts';
import { mergeVerifiedIntoKit, type VerifiedFile } from './criteria-verify-lib.ts';

const today = process.env.TODAY ?? new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const moved = readMoved(); // §69 합쳐서 없앤 쪽의 원문도 읽어 남은 쪽에 보탠다
const all = withMoved(JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as { slug: string; url: string; rolling: boolean; deadline: string | null; name: string; organizer: string | null; aiUse?: string; clauses?: { kind: string; quote: string }[] }[], moved);
const open = all.filter((l) => l.rolling || (l.deadline && l.deadline >= today));
const sha = (u: string) => createHash('sha1').update(u).digest('hex');

const clean = (q: string | null): string | null => {
  if (!q) return null;
  const s = sanitizeQuote(q);
  return s && !findForbidden(s).length ? s : null;
};

import { extractBrief } from './brief-originals.ts';
const out: Record<string, KitQuotes> = {};
const bodies = readBodies();
const banOf = (text: string): string | null => { const q = aiBanQuote(text); return q && !findForbidden(q).length ? q : null; };
let read = 0;
for (const l of open) {
  const f = join('.cache/orig', `${sha(l.url)}.html`);
  const shown = (bodies.get(l.url)?.lines ?? []).join('\n');   // 상세에 옮겨 보여 주는 공고 내용 — 여기 적힌 금지를 놓치면 화면과 초안이 어긋난다(12/23 2차 검수 16쪽)
  if (!existsSync(f)) {
    const only = banOf(shown);
    if (only) out[l.slug] = { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: l.url, aiBanQuote: only };
    continue;
  }
  read++;
  const raw = readFileSync(f, 'utf8');
  const k = extractKit(pageText(raw), l.url);
  // AI 전면 금지 문장은 본문 밖(스크립트·JSON 다른 칸)에도 있어 줄 단위 원문 글자(ruleText)로 읽는다 — 12/07 판정 4회차 26건
  // 금지 문장은 화면 인용이 아니라 초안을 막는 신호 — 인용 정리(sanitizeQuote)에 걸려 버려지면 막지 못한다(Crackhunt·Verilog Verse), 개인정보 금지 토큰 검사만
  const ban = banOf(`${shown}\n${ruleText(raw)}`);
  const q: KitQuotes = { criteriaQuote: clean(k.criteriaQuote), purposeQuote: clean(k.purposeQuote), judgesQuote: clean(k.judgesQuote), source: l.url, ...(ban ? { aiBanQuote: ban } : {}) };
  const brief = !ban && l.aiUse !== 'FORBIDDEN' && !q.purposeQuote && extractBrief(l, raw);
  if (brief) q.brief = brief;
  if (q.brief || q.criteriaQuote || q.purposeQuote || q.judgesQuote || ban) out[l.slug] = q;
}
// 같은 대회가 여러 사이트에 올라와 원문마다 금지 문장 유무가 다르다(문익환 희곡: 씽굿 있음·링커리어 없음, 링커리어 쪽이 추천 1순위로 초안이 나감) — 같은 대회 열쇠로 형제에게도
const banByKey = new Map<string, string>();
for (const l of open) {
  // 씨앗 = 원문 금지 문장, 없으면 조항 판독이 이미 금지로 본 공고의 AI 조항 인용(원문 글자)
  const b = out[l.slug]?.aiBanQuote ?? (l.aiUse === 'FORBIDDEN' ? l.clauses?.find((c) => c.kind === 'AI_USE' || c.kind === 'ORIGINALITY_PLEDGE')?.quote ?? null : null);
  const k = contestKey(l.name, l.organizer);
  if (b && k && !banByKey.has(k)) banByKey.set(k, b);
}
let sibling = 0;
for (const l of open) {
  const k = contestKey(l.name, l.organizer);
  const b = k ? banByKey.get(k) : undefined;
  if (!b || out[l.slug]?.aiBanQuote) continue;
  out[l.slug] = { ...(out[l.slug] ?? { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: l.url }), aiBanQuote: b };
  sibling++;
}
// 평가항목 교차 확인 결과(data/criteria-verified.json — verify-criteria.ts가 만든다)는 이 파일을 다시 써도 잃지 않게 합친다
const verified = existsSync('data/criteria-verified.json') ? (JSON.parse(readFileSync('data/criteria-verified.json', 'utf8')) as VerifiedFile) : {};
const urlOf = Object.fromEntries(all.map((l) => [l.slug, l.url]));
const merged = mergeVerifiedIntoKit(foldMoved(out, moved), verified, urlOf);
const text = JSON.stringify(merged);
const bad = findForbidden(text);
if (bad.length) { console.error('금지 토큰', bad); process.exit(1); }
writeFileSync('data/kit.json', text + '\n');
const v = Object.values(out);
console.log(JSON.stringify({ open: open.length, originalRead: read, withAny: v.length, criteria: v.filter((x) => x.criteriaQuote).length, purpose: v.filter((x) => x.purposeQuote).length, judges: v.filter((x) => x.judgesQuote).length, aiBan: v.filter((x) => x.aiBanQuote).length, aiBanSibling: sibling }));
