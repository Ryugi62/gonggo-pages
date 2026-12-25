// SPEC §79 — 화면에서 그리는 글에 한 줄 묶음을 넣는다(서버가 그리는 글은 Keep.astro). 무엇이 덩어리인지는 domain/format.ts keepParts 한 곳
import { keepDate, keepParts } from '../domain/format.ts';

export function setKept(el: Element, text: string): void {
  el.replaceChildren(...keepParts(keepDate(text)).flatMap((p): (string | Element)[] => {
    if (p.brk && !p.inline) return [document.createElement('wbr')];
    if (!p.keep) return [p.text];
    const s = document.createElement(p.inline ? 'nobr' : 'span'); if (!p.inline) s.className = 'nb'; s.textContent = p.text;
    return p.inline && p.brk ? [document.createElement('wbr'), s] : [s];   // 괄호 앞은 줄을 바꿔도 되는 자리(크롬과 같게). 없으면 사파리가 낱말 가운데를 자른다
  }));
}
