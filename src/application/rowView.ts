// 공고 줄과 큰 칸(SPEC §110) — 화면 스크립트가 그리는 쪽. 서버가 그리는 RelatedRows·LeadCard와 같은 칸, 같은 순서여야 자료가 와도 줄이 안 바뀐다.
import { AI_POLISH_LABEL, dayText, leftText, leftDays, SHELF_CLOSED, SHELF_COLOR, type ShelfTopic } from '@gonggokok/core';
import { setKept } from './keepText.ts';

export interface RowData { slug: string; name: string; organizer?: string | null; category: string; deadline: string | null; deadlineTime?: string | null; prize?: string | null; aiUse?: string | null; who?: string | null; shelf?: string }
const el = (tag: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
/** 주최 줄 끝 AI 표시 — 색과 글자는 옛 줄 그대로 */
export const aiMark = (aiUse: string | null | undefined, polish: boolean): { tone: string; text: string } | null =>
  aiUse !== 'FORBIDDEN' && aiUse !== 'ALLOWED' ? null : polish ? { tone: 'orange', text: ` · ${AI_POLISH_LABEL}` } : aiUse === 'FORBIDDEN' ? { tone: 'red', text: ' · AI 사용 금지' } : { tone: 'green', text: ' · AI 사용 가능' };
/** 남은 날 색 — 3일까지 주황 */
export const leftTone = (deadline: string | null, today: string): string => { const n = leftDays(deadline, today); return n !== null && n >= 0 && n <= 3 ? 'warn' : ''; };
export interface RowOpt { today: string; org: string; when?: string | null; polish?: boolean; fit?: string | null; href?: string; extra?: string | null }
export function rowLink(l: RowData, o: RowOpt): HTMLAnchorElement {
  const a = el('a', 'row nr') as HTMLAnchorElement; a.href = o.href ?? `/g/${l.slug}/`;
  const rt = el('span', 'rt'), b = el('b'); setKept(b, l.name);
  const org = el('span', 'o', o.org);
  const ai = aiMark(l.aiUse, !!o.polish); if (ai) { const s = el('span', '', ai.text); s.dataset.findAi = ai.tone; org.append(s); }
  if (o.fit) org.append(el('span', 'fit', ` · ${o.fit}`));
  rt.append(b, org);
  if (o.when) { const w = el('span', 'tk'); setKept(w, o.when); rt.append(w); }
  if (o.extra) rt.append(el('span', 'tk', o.extra));
  const q = el('span', 'q'); if (l.prize) q.append(el('strong', '', l.prize)); if (l.who) q.append(l.who);
  const d = el('span', 'd'); d.append(el('span', '', dayText(l.deadline, o.today)), el('em', `lf ${leftTone(l.deadline, o.today)}`.trim(), leftText(l.deadline, o.today, l.deadlineTime)));
  a.append(rt, q, d); return a;
}
/** 큰 칸 — 오른쪽 아래는 상금, 없으면 남은 날 */
export function leadCard(l: RowData, o: { today: string; org: string }): HTMLAnchorElement {
  const a = el('a', 'cd') as HTMLAnchorElement; a.href = `/g/${l.slug}/`; a.style.setProperty('--c', SHELF_COLOR[l.shelf as ShelfTopic] ?? SHELF_CLOSED);
  const b = el('b'); setKept(b, l.name);
  const foot = el('span'); foot.append(el('u', '', l.deadline ? `${dayText(l.deadline, o.today)}까지` : '상시'), el('u', 'pz', l.prize || leftText(l.deadline, o.today, l.deadlineTime)));
  a.append(el('i', '', o.org), b, foot); return a;
}
