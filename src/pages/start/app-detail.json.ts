import all from '../../../data/app-slugs.json';
import prep from '../../../data/app-prep-slugs.json';

// §55 4회차(검수 4회차 r1) — 앱에 준비 틀은 없고 공고 상세(/p/<slug>.html)는 있는 slug. 잠김 화면이 「토스 앱에서 이 공고 열기」를 걸 때만 받는다.
const inPrep = new Set<string>(prep as string[]);
const slugs = (all as string[]).filter((s) => !inPrep.has(s));
export function GET() {
  return new Response(JSON.stringify(slugs), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
