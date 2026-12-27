// 곧 열릴 쪽 줄·펼침·미리보기 HTML(정한모양-곧열릴공고-2026-12-27 §3·§4). 서버와 스크립트가 같은 함수로 그려 열릴 때 줄이 바뀌지 않는다. 순수
import type { SoonRow } from './upcoming.ts';
import { dDayLabel, keepParts, withStop, ROOM } from '../domain/format.ts';
import { badgeClassOfDday } from '../domain/freshness.ts';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** 12/27 — 줄 글에 괄호 묶음(SPEC §79). 사파리 26.4는 「육성(⏎프리팁스)」처럼 여는 괄호 바로 뒤에서 줄을 바꾼다. 덩어리는 keepParts 한 곳, 모양은 Keep.astro flat과 같게(nobr — .row .rt span 규칙에 안 걸림) */
export const kept = (s: string, room: number = ROOM.text): string => withStop(keepParts(s, room, { closeStop: true })).map((p) => (p.keep ? `${p.brk ? '<wbr>' : ''}<nobr>${esc(p.text)}</nobr>` : p.brk ? (p.soft ? '<wbr class="w">' : '<wbr>') : esc(p.text))).join('');
const mon = (m: string): number => Number(m.slice(5));
const dday = (deadline: string | null, today: string): { label: string; tone: string } => {
  if (!deadline) return { label: '상시', tone: '' };
  const l = dDayLabel(deadline, today);
  return { label: l === 'D-day' ? '오늘 마감' : l, tone: badgeClassOfDday(l) };
};
export const isLive = (r: SoonRow): boolean => r.l?.kind === 'live';
/** 오른쪽 꼬리표 글 */
export const tagText = (r: SoonRow): string => (r.over ? `${mon(r.m)}월 예정 지남` : `${r.tag} 예정`);
export const line2 = (r: SoonRow): string => [r.type, r.reg, r.budget].filter(Boolean).join(' · ');
/** 셋째 줄: 맡은 곳, 비면 부처 원문 그대로(정한 글 셋째 줄 12/27 — 61줄은 맡은 기관 없이 부처·지자체가 직접) */
export const line3 = (r: SoonRow): string => (r.over ? '아직 실제 공고를 못 찾았어요' : r.org || r.gov);
export const monthHead = (m: string): string => `${m.slice(0, 4)}년 ${mon(m)}월`;

export function rowHtml(r: SoonRow, today: string): string {
  const rt = (live: boolean) => `<span class="rt">${live ? '<span class="up-live">공고 떴어요</span>' : ''}<b>${kept(r.biz, ROOM.row)}</b><span>${kept(line2(r))}</span><span class="cmp">${kept(line3(r))}</span></span>`;
  if (isLive(r)) {
    const d = dday(r.l!.deadline, today);
    return `<li data-up="${r.id}"><a class="row up" href="/g/${esc(r.l!.slug)}/"><span class="bd${d.tone ? ` ${d.tone}` : ''}">${d.label}</span>${rt(true)}</a></li>`;
  }
  return `<li data-up="${r.id}"><button type="button" class="row up" aria-expanded="false" aria-controls="up-x-${r.id}"><span class="bd up-bd">${esc(tagText(r))}</span>${rt(false)}</button></li>`;
}

const SRC_NOTE = '예정 달은 바뀔 수 있어요. 신청은 실제 공고가 뜨면 열려요.';
function body(r: SoonRow, today: string): string {
  const rel = r.l?.kind === 'rel' ? (() => { const d = dday(r.l!.deadline, today); return `<a class="up-rel" href="/g/${esc(r.l!.slug)}/"><span><small>관련 공고가 떴어요 · 기관이 내는 공고</small>${kept(r.l!.name)}</span><span class="bd${d.tone ? ` ${d.tone}` : ''}">${d.label}</span></a>`; })() : '';
  return `${r.summary ? `<p>${kept(r.summary)}</p>` : ''}<dl class="up-dl">${r.support.length ? `<dt>지원 내용</dt><dd><ul>${r.support.map((s) => `<li>${kept(s)}</li>`).join('')}</ul></dd>` : ''}`
    + `${r.target ? `<dt>대상</dt><dd>${kept(r.target)}</dd>` : ''}${r.money ? `<dt>예산</dt><dd>${r.money.split('\n').map((l) => kept(l)).join('<br>')}</dd>` : ''}`
    + `<dt>맡은 곳</dt><dd>${kept(r.gov)}${r.org ? `<br>${kept(r.org)}` : ''}</dd><dt>예정 달</dt><dd>${kept(r.when)}</dd></dl>${rel}`;
}
/** 폰: 줄 아래 펼침 */
export const moreHtml = (r: SoonRow, today: string, src: string): string =>
  `<div class="up-more" id="up-x-${r.id}">${body(r, today)}<p class="up-src">${SRC_NOTE}<br><a href="${esc(src)}" target="_blank" rel="noopener">통합공고 원문 보기 ↗</a></p></div>`;
/** PC: 오른쪽 미리보기 칸 */
export const previewHtml = (r: SoonRow, today: string, src: string): string =>
  `<div class="up-pv"><small>곧 열림 · ${kept(tagText(r))}</small><h2>${kept(r.biz, ROOM.title)}</h2><hr><div class="up-more">${body(r, today)}</div>`
  + `<a class="src-btn" href="${esc(src)}" target="_blank" rel="noopener">통합공고 원문 보기 ↗</a><p class="up-src up-c">신청 단추는 실제 공고가 뜨면 생겨요. 예정 달은 바뀔 수 있어요.</p></div>`;

/** 달 묶음 목록 HTML. 7월 이후 첫 달 머리에 m-later */
export function listHtml(rows: readonly SoonRow[], today: string): string {
  const count = new Map<string, number>();
  for (const r of rows) count.set(r.m, (count.get(r.m) ?? 0) + 1);
  let h = '', cur = '', later = false;
  for (const r of rows) {
    if (r.m !== cur) {
      if (cur) h += '</ul>';
      cur = r.m;
      const lt = !later && mon(cur) >= 7 && cur.startsWith('2027');
      if (lt) later = true;
      h += `<h2 class="up-mh" id="m-${cur}"${lt ? ' data-later' : ''}>${monthHead(cur)}<small>${count.get(cur)}건</small></h2><ul class="rows up-rows">`;
    }
    h += rowHtml(r, today);
  }
  return h ? `${h}</ul>` : '';
}
/** 달 칩: 1월…6월은 따로, 7월 이후 하나. 거른 결과로 다시 셈 */
export function monthChips(rows: readonly SoonRow[]): { key: string; label: string; n: number; target: string }[] {
  const out: { key: string; label: string; n: number; target: string }[] = [];
  for (const r of rows) {
    const late = mon(r.m) >= 7 && r.m.startsWith('2027');
    const key = late ? 'later' : r.m;
    const last = out.find((c) => c.key === key);
    if (last) last.n++; else out.push({ key, label: late ? '7월 이후' : `${mon(r.m)}월`, n: 1, target: `m-${r.m}` });
  }
  return out;
}
export const chipsHtml = (rows: readonly SoonRow[]): string =>
  monthChips(rows).map((c, i) => `<a class="chip gray${i ? '' : ' on'}" href="#${c.target}" data-key="${c.key}"${i ? '' : ' aria-current="true"'}>${c.label}<span>${c.n}</span></a>`).join('');
/** 와/과: 끝 글자에 받침이 있으면 과 */
export const gwa = (w: string): string => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '과' : '와'; };
/** 머리 아래 한 줄 */
export function subLine(n: number, f: { reg?: string; type?: string; q?: string }): string {
  if (f.q) return `‘${f.q}’ ${n.toLocaleString('ko-KR')}건`;
  const who = f.reg ? (f.reg === '전국만' ? '전국 사업' : `${f.reg}${gwa(f.reg)} 전국 사업`) : '';
  if (who || f.type) return `${[who, f.type].filter(Boolean).join(' · ') || ''} ${n.toLocaleString('ko-KR')}건`.trim();
  return `2027년에 열릴 창업 지원사업 ${n.toLocaleString('ko-KR')}건`;
}
