// AI 초안 입력 — 빌드 때 열린 공고 → 서버가 slug만 받고도 프롬프트를 만들 재료(deploy/api/data/draft-input.json). 런타임 스크래핑 없음.
// 칸은 draftPrompt·draftViolations·parseDraft가 읽는 것만(이름·주최·자격·평가문장·kit 인용·aiUse + 평가항목·목적). 금지 공고는 aiUse만(서버가 생성 0으로 거절).
import { writeFileSync, mkdirSync, statSync } from 'node:fs';
import { buildPrepFrame, draftAllowed } from '@gonggokok/core';
import { buildPool } from '../src/application/startFlow.ts';
import { attachKit } from '../src/application/frameBoard.ts';
import { readFileSync } from 'node:fs';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';
const kit = JSON.parse(readFileSync('data/kit.json', 'utf8'));
const prep = JSON.parse(readFileSync('data/prep.json', 'utf8'));
const today = buildDay();
const allListings = readListings(LISTINGS_PATH).listings;
import { findForbidden } from '../src/domain/privacy.ts';

const pool = attachKit(buildPool(allListings, prep as never, today), kit as never);
const out: Record<string, unknown> = {};
let usable = 0, forbidden = 0;
for (const l of pool) {
  if (!draftAllowed(l)) { out[l.slug] = { l: { name: l.name, aiUse: l.aiUse }, criteria: [], purpose: { text: '', fromSource: false } }; forbidden++; continue; }
  const f = buildPrepFrame(l, today);
  out[l.slug] = {
    l: { name: l.name, organizer: l.organizer ?? null, eligibilityQuote: l.eligibilityQuote ?? null, judging: l.judging ?? null, aiUse: l.aiUse, kit: l.kit ? { criteriaQuote: l.kit.criteriaQuote, purposeQuote: l.kit.purposeQuote } : null },
    criteria: f.criteria.map((c) => ({ name: c.name, weight: c.weight })),
    purpose: { text: f.purpose.text, fromSource: f.purpose.fromSource },
  };
  if (f.criteria.length) usable++;
}
const text = JSON.stringify(out);
const bad = findForbidden(text);
if (bad.length) { console.error('금지 토큰', bad); process.exit(1); }
mkdirSync('deploy/api/data', { recursive: true });
writeFileSync('deploy/api/data/draft-input.json', text + '\n');
console.log(`draft-input: ${pool.length}건 · 초안 가능 ${usable} · AI 금지 ${forbidden} · ${(statSync('deploy/api/data/draft-input.json').size / 1024).toFixed(0)}KB`);
