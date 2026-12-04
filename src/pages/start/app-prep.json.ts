import slugs from '../../../data/app-prep-slugs.json';

// §55 — 잠김 화면이 「토스 앱에서 이 공고 준비 틀 열기」를 걸 수 있는 공고 slug 목록(앱 번들 준비 틀 후보 ∩ 웹 공고). 잠김일 때만 받는다.
export function GET() {
  return new Response(JSON.stringify(slugs), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
