// AI 초안 입력 — 빌드 때 열린 공고 → 서버가 slug만 받고도 프롬프트를 만들 재료(deploy/api/data/draft-input.json). 런타임 스크래핑 없음.
// 칸은 draftPrompt·draftViolations·parseDraft가 읽는 것만(이름·주최·자격·평가문장·kit 인용·aiUse + 평가항목·목적). 금지 공고는 aiUse만(서버가 생성 0으로 거절).
import { existsSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { buildPrepFrame, draftAllowed, draftGate } from '@gonggokok/core';
import { buildPool } from '../src/application/startFlow.ts';
import { attachKit } from '../src/application/frameBoard.ts';
import { readFileSync } from 'node:fs';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { withTrack } from '../src/domain/tracks.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { readLending } from '../src/adapters/lendingStore.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';
const kit = JSON.parse(readFileSync('data/kit.json', 'utf8'));
const prep = JSON.parse(readFileSync('data/prep.json', 'utf8'));
const today = buildDay();
// §70 초안과 팀 모집은 마지막 부문이 끝날 때까지 연다
const tracks = readDeadlineTracks();
const allListings = readListings(LISTINGS_PATH).listings.map((l) => withTrack(l, tracks.get(l.url)?.slice(-1), today));
import { findForbidden } from '../src/domain/privacy.ts';
import { extendKitFromOriginals, keepLongerQuotes } from './criteria-originals.ts';

const BASE = 'deploy/api/data';
const OUT = process.env.DRAFT_OUT ?? BASE; // 빌드는 dist/app-data로 — 팀·초안 서버가 사이트와 같은 날 자료를 읽는다(§66)

// 잘린 평가 인용(kit.json은 ≤300자 …)은 이미 가진 원문(.cache/orig)으로 다시 읽는다 — 서버 입력에만 쓰고 kit.json은 그대로
const ext = extendKitFromOriginals(attachKit(buildPool(allListings, prep as never, today, readLending(allListings)), kit as never));   // lending = 빌려 주는 공고(12/26)
const before = existsSync(`${BASE}/draft-input.json`) ? JSON.parse(readFileSync(`${BASE}/draft-input.json`, 'utf8')) as Record<string, { l?: { kit?: { criteriaQuote?: string | null } | null } }> : {};
const pool = keepLongerQuotes(ext.listings, Object.fromEntries(Object.entries(before).map(([k, v]) => [k, v.l?.kit?.criteriaQuote])));
const out: Record<string, unknown> = {};
let usable = 0, forbidden = 0, notWriting = 0;
for (const l of pool) {
  // 원문 금지 문장(kit.aiBanQuote)으로 막힌 공고도 서버 입력엔 FORBIDDEN — 서버 관문(draftGate)은 이 입력의 aiUse만 본다
  if (!draftAllowed(l)) { out[l.slug] = { l: { name: l.name, aiUse: 'FORBIDDEN' }, criteria: [], purpose: { text: '', fromSource: false } }; forbidden++; continue; }
  const f = buildPrepFrame(l, today);
  if (f.source === '공식' && l.kit?.criteriaVerified?.agree !== true) {
    throw Error('원문과 교차 확인한 평가 기준이 없습니다. ' + l.slug);
  }
  out[l.slug] = {
    l: { name: l.name, category: l.category, organizer: l.organizer ?? null, eligibilityQuote: l.eligibilityQuote ?? null, judging: l.judging ?? null, ...(l.deliverable ? {deliverable:l.deliverable} : {}), ...(l.lending ? { lending: true } : {}), ...(l.formOnly ? { formOnly: true } : {}), aiUse: l.aiUse, kit: l.kit ? { criteriaQuote: l.kit.criteriaQuote, purposeQuote: l.kit.purposeQuote, ...(l.kit.brief && l.kit.source === l.url ? { brief: l.kit.brief } : {}) } : null },
    source: f.source,
    // pos = 원문 순서(초안 목차) · evidence = 넣을 근거 후보 2개(프롬프트가 항목 옆에 싣는다)
    criteria: f.criteria.map((c) => ({ name: c.name, weight: c.weight, pos: c.pos ?? 0, evidence: c.evidence.slice(0, 2) })),
    purpose: { text: f.purpose.text, fromSource: f.purpose.fromSource },
  };
  const gate = draftGate(l, f);
  if (gate === 'not_writing') notWriting++;
  else if (!gate) usable++;
}
const text = JSON.stringify(out);
const bad = findForbidden(text);
if (bad.length) { console.error('금지 토큰', bad); process.exit(1); }
mkdirSync(OUT, { recursive: true });
// API 컨테이너에는 정적 사이트 dist가 없다. 같은 공개 공고만 배포 자료에 넣는다.
const live = new Map(allListings.map(l=>[l.slug,l]));
const team = Object.keys(out).map(slug=>{
  const { name, deadline, deadlineTime } = live.get(slug)!;
  return { slug, name, deadline:deadline ?? null, deadlineTime:deadlineTime ?? null };
});
const publicInfo = JSON.stringify(team);
if (findForbidden(publicInfo).length) throw Error('모집 공고에 공개 금지 정보가 있습니다');
writeFileSync(`${OUT}/team-catalog.json`,publicInfo+'\n');
writeFileSync(`${OUT}/draft-input.json`, text + '\n');
console.log(`draft-input: ${pool.length}건 · 원문 재판독 ${ext.count}건 · 초안 가능 ${usable} · 준비 틀만(급부 지원 not_writing) ${notWriting} · AI 금지 ${forbidden} · ${(statSync(`${OUT}/draft-input.json`).size / 1024).toFixed(0)}KB`);
