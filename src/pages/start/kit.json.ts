import { startKit } from '../../adapters/site/startKit.ts';

// SPEC §52 — 채점표 인용(공식 평가 문장·주최 목적·공개 심사위원). 인용이 잡힌 열린 공고만, 화면이 pool에 붙인다.
export function GET() {
  return new Response(JSON.stringify(startKit()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
