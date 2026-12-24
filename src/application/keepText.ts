// SPEC §79 — 화면에서 그리는 글에 한 줄 묶음을 넣는다(서버가 그리는 글은 Keep.astro). 무엇이 덩어리인지는 domain/format.ts keepParts 한 곳
import { keepDate, keepParts } from '../domain/format.ts';

export function setKept(el: Element, text: string): void {
  el.replaceChildren(...keepParts(keepDate(text)).map((p) => {
    if (!p.keep) return p.text;
    const s = document.createElement('span'); s.className = 'nb'; s.textContent = p.text;
    return s;
  }));
}
