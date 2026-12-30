import { compactPool } from '../../application/startFlow.ts';
import { startPool } from '../../adapters/site/startPool.ts';

// SPEC v1.0 — 추천 재료(열린 공고, 공개 필드 + 공식 평가 문장). 압축 배열, 화면이 decodePool로 푼다.
export function GET() {
  return new Response(JSON.stringify(compactPool(startPool())), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
