// AI 초안 캐시 데우기 — 추천에 자주 뜨는 공고(대표 조건 조합 → core recommend 상위 3)를 빈도순으로 라이브 경로에 한 번씩 불러 캐시를 채운다.
// 5초 조건은 캐시 적중이 지킨다(첫 생성은 느릴 수 있음). 서버 IP 속도 제한(분당 10)을 지키려고 6.5초 간격.
// 사용: node scripts/warm-draft.ts [개수=60] [주소=https://gonggo.oaksoo.com]   (DRY=1이면 목록만)
import { readFileSync } from 'node:fs';
import { recommend, draftGate, STATUSES, FIELDS, GOALS, MODES, type Conditions } from '@gonggokok/core';
import { buildPool } from '../src/application/startFlow.ts';
import { attachKit } from '../src/application/frameBoard.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, buildDay, CANONICAL_ORIGIN } from '../src/infrastructure/config.ts';

const N = Number(process.argv[2] ?? 60);
const BASE = process.argv[3] ?? CANONICAL_ORIGIN;
const today = buildDay();
const pool = attachKit(buildPool(readListings(LISTINGS_PATH).listings, JSON.parse(readFileSync('data/prep.json', 'utf8')), today), JSON.parse(readFileSync('data/kit.json', 'utf8')));
const input = JSON.parse(readFileSync('deploy/api/data/draft-input.json', 'utf8')) as Record<string, { l: Parameters<typeof draftGate>[0]; source?: string; criteria: unknown[] }>;

const freq = new Map<string, number>();
for (const status of STATUSES) for (const field of FIELDS) for (const goal of GOALS) for (const hoursPerWeek of [3, 8, 15]) for (const mode of MODES) for (const region of [null, '서울', '경남']) {
  const c: Conditions = { status, age: status === '대학생' ? 22 : 26, field, goals: [goal], hoursPerWeek, region, mode };
  for (const r of recommend(pool, c, today, 3)) freq.set(r.listing.slug, (freq.get(r.listing.slug) ?? 0) + 1);
}
const slugs = [...freq.entries()].filter(([s]) => input[s] && !draftGate(input[s].l, input[s])).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, N).map(([s]) => s);
console.log(`데우기 대상 ${slugs.length}건 (추천에 뜬 서로 다른 공고 ${freq.size}건 중 상위)`);
if (process.env.DRY) { console.log(slugs.join('\n')); process.exit(0); }

let ok = 0, fb = 0, ms: number[] = [];
const reasons: Record<string, number> = {};
for (const s of slugs) {
  const t = Date.now();
  const r = await fetch(`${BASE}/api/team/draft?s=${s}`).then((x) => x.json()).catch(() => ({ fallback: 'frame', reason: 'network' }));
  ms.push(Date.now() - t);
  if (r.ok) ok++; else { fb++; reasons[r.reason] = (reasons[r.reason] ?? 0) + 1; }
  await new Promise((res) => setTimeout(res, 6500));
}
console.log(`데우기 끝 — 캐시 확인 ${ok} · 준비 틀 ${fb} ${JSON.stringify(reasons)} · 중앙값 ${ms.sort((a, b) => a - b)[Math.floor(ms.length / 2)]}ms`);
