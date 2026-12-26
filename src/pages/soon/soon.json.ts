import { soon, soonSource } from '../../adapters/site/soon.ts';
import { today } from '../../adapters/site/data.ts';

// 곧 열릴 쪽·찾기 줄이 따로 받는 자료(쪽 HTML에는 오늘 달과 다음 달 줄만 서버가 그린다)
export function GET() {
  return new Response(JSON.stringify({ today, source: soonSource, rows: soon }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
