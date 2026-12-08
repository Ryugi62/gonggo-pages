import { allListings, today } from '../../../adapters/site/data.ts';
import { pastIndexOf } from '../../../application/awardFlow.ts';

// 웹 23회차 r1 — 후기 틀 「어느 대회에서 받았어요?」 후보에 쓰는 지난 대회 색인. 빌드 때 마감이 지난 365일 안의 공고 [slug, 이름, 마감일]만 담는다(원문·자격·상금 없음).
export function GET() {
  return new Response(JSON.stringify(pastIndexOf(allListings, today, 365)), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
