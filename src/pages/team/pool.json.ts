import { teamPool } from '../../adapters/site/teamPool.ts';

// SPEC §125 — 팀원 찾기가 읽는 열린 공고(팀이 필요 없는 공고는 뺀다). pick = 색 칸과 목록에 올리는 대회
export function GET() {
  return new Response(JSON.stringify(teamPool()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
