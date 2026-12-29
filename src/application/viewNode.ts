// SPEC §125 AC-125-8 — 화면을 노드로 적는다. 서버는 글자로(toHtml), 브라우저는 요소로(toDom) 바꾼다. 사용자 글은 늘 글자로만 들어간다.
import { keepDate, keepParts, withStop, ROOM } from '../domain/format.ts';

export type Attrs = Record<string, string | number | boolean | null | undefined>;
export interface El { t: string; a: Attrs; c: Node_[] }
export type Node_ = El | string | number | null | undefined | false | Node_[];
export const h = (t: string, a: Attrs = {}, ...c: Node_[]): El => ({ t, a, c });

/** 날짜, 큰 수, 괄호가 줄 끝에서 안 갈라지게(§79) — keepText.setKept와 같은 규칙 */
export const kept = (text: string, room: number = ROOM.text): Node_[] => withStop(keepParts(keepDate(text), room)).flatMap((p): Node_[] => {
  if (p.brk && !p.inline) return [h('wbr', p.soft ? { class: 'w' } : {})];
  if (!p.keep) return [p.text];
  if (!p.inline) return [h('span', { class: 'nb' }, p.text)];
  return p.brk ? [h('wbr'), h('nobr', {}, p.text)] : [h('nobr', {}, p.text)];
});
export const keptName = (text: string) => kept(text, ROOM.row);

const VOID = new Set(['input', 'br', 'wbr', 'img']);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export function toHtml(n: Node_): string {
  if (n === null || n === undefined || n === false) return '';
  if (Array.isArray(n)) return n.map(toHtml).join('');
  if (typeof n !== 'object') return esc(String(n));
  const a = Object.entries(n.a).map(([k, v]) => (v === null || v === undefined || v === false ? '' : v === true ? ` ${k}` : ` ${k}="${esc(String(v))}"`)).join('');
  return VOID.has(n.t) ? `<${n.t}${a}>` : `<${n.t}${a}>${n.c.map(toHtml).join('')}</${n.t}>`;
}
export function toDom(n: Node_, doc: Document = document): (Node | string)[] {
  if (n === null || n === undefined || n === false) return [];
  if (Array.isArray(n)) return n.flatMap((x) => toDom(x, doc));
  if (typeof n !== 'object') return [String(n)];
  const e = doc.createElement(n.t);
  for (const [k, v] of Object.entries(n.a)) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : String(v));
  e.append(...n.c.flatMap((x) => toDom(x, doc)));
  return [e];
}
