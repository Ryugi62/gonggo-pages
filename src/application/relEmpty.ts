// 12/26 — 비슷한 공고 줄이 날 지남(dayScript)으로 다 숨으면 제목만 남는다. 처음부터 없는 쪽과 같은 글을 그 자리에 단다.
// 쪽 HTML에 글을 미리 실으면 40KB 가까운 쪽이 넘쳐 공고 내용이 덜려서(12쪽), 따로 받는 스크립트에서 만든다.
import { kindLine, type Listing } from '@gonggokok/core';
export const REL_EMPTY = '지금 접수 중인 비슷한 대회가 없어요.';
type El = { children: ArrayLike<{ hidden: boolean }>; nextElementSibling: { classList: { contains(c: string): boolean } } | null; after(n: unknown): void };
type Doc = { querySelectorAll(s: string): ArrayLike<El>; createElement(t: 'p'): { className: string; textContent: string | null } };
export function fillRelEmpty(doc: Doc, category: Listing['category']): number {
  let n = 0;
  Array.prototype.forEach.call(doc.querySelectorAll('ul[data-rows="rel"]'), (ul: El) => {
    if (!ul.children.length || Array.prototype.some.call(ul.children, (li: { hidden: boolean }) => !li.hidden)) return;
    if (ul.nextElementSibling?.classList.contains('rel-empty')) return;
    const p = doc.createElement('p'); p.className = 'sub rel-empty'; p.textContent = kindLine(category, REL_EMPTY); ul.after(p); n++;
  });
  return n;
}
