import { shelfPool } from '../../adapters/site/shelf.ts';

// SPEC §110 — 첫 화면과 필터가 읽는 열린 공고 모두(오디션 포함). 추천은 오디션을 뺀 pool.json을 그대로 쓴다
export function GET() {
  return new Response(JSON.stringify(shelfPool()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
