// AI 초안 캐시 데우기 — 질문 답 전 조합(75) × core recommend 상위 3의 합집합 + 공식 평가항목 공고를 라이브 경로에 한 번씩 불러 캐시를 채운다.
// 5초 조건은 캐시 적중이 지킨다(첫 생성은 시한 4.5초 언저리 — 12/07 실측 3건 중 2건 warming). 서버 IP 속도 제한(분당 10)을 지키려고 6.5초 간격.
// 사용: node scripts/warm-draft.ts [상한=150] [주소=https://gonggo.oaksoo.com]   (DRY=1이면 목록만) — 서버 WARM_CAP 150까지만(나머지는 사람 몫)
import { readFileSync } from 'node:fs';
import { recommend, draftGate, intakeToConditions } from '@gonggokok/core';
import { intakeCombos, warmTargets } from './warm-draft-lib.ts';
import { buildPool } from '../src/application/startFlow.ts';
import { attachKit } from '../src/application/frameBoard.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { readLending } from '../src/adapters/lendingStore.ts';
import { LISTINGS_PATH, buildDay, CANONICAL_ORIGIN } from '../src/infrastructure/config.ts';

const N = Math.min(Number(process.argv[2] ?? 150), 150);
const BASE = process.argv[3] ?? CANONICAL_ORIGIN;
const today = buildDay();
const all = readListings(LISTINGS_PATH).listings;
const pool = attachKit(buildPool(all, JSON.parse(readFileSync('data/prep.json', 'utf8')), today, readLending(all)), JSON.parse(readFileSync('data/kit.json', 'utf8')));
const input = JSON.parse(readFileSync('deploy/api/data/draft-input.json', 'utf8')) as Record<string, { l: Parameters<typeof draftGate>[0]; source?: string; criteria: unknown[] }>;

// 대상 = 질문 답 전 조합 75(core INTAKE_QUESTIONS) × 추천 상위 3의 합집합 + 공식 평가항목 공고 (고르는 규칙은 warm-draft-lib.ts, 시험 tests/warmDraft.test.ts)
const t = warmTargets({
  combos: intakeCombos(),
  recommendFn: (a) => recommend(pool, intakeToConditions(a), today, 3).map((r) => r.listing.slug),
  input,
  gate: (e: { l: Parameters<typeof draftGate>[0] }) => draftGate(e.l, e as never),
  cap: N,
});
const slugs = t.slugs;
console.log(`데우기 대상 ${slugs.length}건 = 추천 상위 3 합집합 ${t.fromRecommend}(뜬 공고 ${t.distinctRecommended}건 중 초안 가능) + 공식 평가항목 추가 ${t.fromOfficial} · 상한 ${N}(서버 데우기 상한 150)`);
if (process.env.DRY) { console.log(slugs.join('\n')); process.exit(0); }

let ok = 0, fb = 0, ms: number[] = [];
const reasons: Record<string, number> = {};
for (const s of slugs) {
  const t = Date.now();
  const r = await fetch(`${BASE}/api/team/draft`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: s, make: true, warm: true }) }).then((x) => x.json()).catch(() => ({ fallback: 'frame', reason: 'network' }));
  ms.push(Date.now() - t);
  if (r.ok) ok++; else { fb++; reasons[r.reason] = (reasons[r.reason] ?? 0) + 1; }
  await new Promise((res) => setTimeout(res, 6500));
}
console.log(`데우기 끝 — 캐시 확인 ${ok} · 준비 틀 ${fb}(warming ${reasons.warming ?? 0}은 뒤에서 계속 만드는 중 — 같은 명령을 한 번 더 돌리면 캐시 적중으로 확인) ${JSON.stringify(reasons)} · 중앙값 ${ms.sort((a, b) => a - b)[Math.floor(ms.length / 2)]}ms`);
