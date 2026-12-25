// SPEC §81 AC-81-5 — 같은 날 두 번째 회차가 앞 회차의 「오늘 새 공고」를 지우지 않게, 지금 실제 주소의 상태 파일에서 이어받는다.
// 깃허브 서버에는 앞 회차의 .cache가 없다(12/25: 79개가 0개로 바뀜). 못 읽으면 알리고 그냥 넘어간다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { CANONICAL_ORIGIN, todayKst } from '../src/infrastructure/config.ts';

const today = process.env.TODAY ?? todayKst();
try {
  const r = await fetch(`${process.env.STATUS_ORIGIN ?? CANONICAL_ORIGIN}/status.json`, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`응답 ${r.status}`);
  const s = await r.json() as { generatedAt: string; newSlugs: string[] };
  const slugs = s.generatedAt.slice(0, 10) === today ? s.newSlugs : [];
  mkdirSync('.cache', { recursive: true });
  if (slugs.length) writeFileSync('.cache/new-slugs.json', JSON.stringify({ date: today, slugs }) + '\n');
  console.log(`오늘 앞 회차의 새 공고 ${slugs.length}개 이어받음`);
} catch (e) { console.log(`::warning::앞 회차의 새 공고를 못 읽음 — 이번 회차 것만 세요(${e})`); }
