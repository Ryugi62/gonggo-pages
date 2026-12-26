// 12/26 — 상세 아래 비슷한 공고는 원래 이름을 두 줄(폭 359 이하 세 줄)까지만 보인다(SPEC §86).
// 모양을 쪽 HTML에 실으면 40KB 가까운 쪽에서 공고 내용이 덜려, relEmpty처럼 따로 받는 스크립트가 style 하나를 단다. 안 돌면 이름이 전부 보인다.
const B = '.rel[data-rows=rel] .row .rt b';
export const REL_CLAMP_CSS = `${B}{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}@media(max-width:359px){${B}{-webkit-line-clamp:3}}`;
type Doc = { createElement(t: 'style'): { textContent: string | null }; head: { append(n: any): void } };
export function clampRelNames(doc: Doc): void {
  const s = doc.createElement('style'); s.textContent = REL_CLAMP_CSS; doc.head.append(s);
}
