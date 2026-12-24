// SPEC §72 — 상세의 「캘린더에 담기」를 누르면 뜨는 고르는 창. 폰은 아래에서 올라오는 창, PC(900 이상)는 단추 바로 밑 상자, 밑에 자리가 모자라면 단추 옆(§78). 글과 주소는 여는 순간 calendarChoice 하나에서 받는다.
// 모양 글은 처음 열 때 한 번만 넣는다 — 상세 쪽 크기(40KB)를 늘리지 않으려고.
import { calAddIntent, type CalendarChoice } from '../domain/ics.ts';
import { keepDate } from '../domain/format.ts';
import { showToast } from './toast.ts';

const CSS = `.cal-pick{box-sizing:border-box;border:0;color:var(--text);background:var(--bg);overscroll-behavior:contain}
.cal-pick:focus{outline:none}
.cal-pick h2{margin:0;font-size:20px;line-height:28px}.cal-pick p{margin:4px 0 12px;font-size:15px;line-height:22px;color:var(--sub)}
.cal-pick a{display:flex;flex-direction:column;justify-content:center;min-height:60px;padding:8px 0;border-top:1px solid var(--line);color:var(--text);text-decoration:none;-webkit-tap-highlight-color:transparent}
.cal-pick a b{font-size:16px;line-height:22px;font-weight:600}.cal-pick a span{font-size:13px;line-height:18px;color:var(--muted)}
.cal-pick a:active{opacity:.6}@media(hover:hover){.cal-pick a:hover b{color:var(--brand-text)}}
.cal-pick button{width:100%;height:52px;margin-top:12px;border:0;border-radius:14px;background:var(--card);color:var(--text);font:inherit;font-size:16px;font-weight:600;cursor:pointer}
@media(prefers-color-scheme:dark){.cal-pick{background:var(--card)}.cal-pick button{background:var(--line)}}
@media(max-width:899px){html:has(.cal-pick[open]){overflow:hidden}.cal-pick{position:fixed;inset:auto 0 0;width:100%;max-width:none;max-height:88dvh;overflow:auto;margin:0;padding:24px 20px calc(20px + env(safe-area-inset-bottom));border-radius:20px 20px 0 0;animation:cal-up .25s cubic-bezier(.2,.8,.2,1)}.cal-pick::backdrop{background:rgba(0,0,0,.45);animation:cal-in .25s}}
@media(min-width:900px){.cal-pick{position:fixed;inset:auto;width:320px;max-height:calc(100dvh - 32px);overflow:auto;margin:0;padding:16px 16px 4px;border:1px solid var(--line);border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.12);animation:cal-in .12s}.cal-pick::backdrop{background:transparent}.cal-pick h2{font-size:16px;line-height:24px}.cal-pick p{margin:2px 0 8px;font-size:13px;line-height:18px}.cal-pick button{display:none}}
@keyframes cal-up{from{transform:translateY(100%)}}@keyframes cal-in{from{opacity:0}}
@media(prefers-reduced-motion:reduce){.cal-pick,.cal-pick::backdrop{animation:none!important}}`;

type Box = { left: number; right: number; bottom: number };
/** PC 창 자리(화면 기준) — 단추 밑 4. 아래로 16이 안 남으면 단추를 덮지 않게 오른쪽 16으로 비켜 창 아래에서 16 위 */
export function sheetSpot(b: Box, height: number, viewH: number): { left: number; top: number } {
  const below = b.bottom + 4;
  return below + height + 16 <= viewH ? { left: b.left, top: below } : { left: b.right + 16, top: Math.max(16, viewH - 16 - height) };
}

const outside = (d: HTMLElement, e: MouseEvent) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
let sheet: HTMLDialogElement | null = null;
let opener: HTMLElement | null = null;
let keyed = false;     // 마지막으로 쓴 것이 키보드인지 — 닫은 뒤 단추에 테두리를 보일지 정한다
let pressed = false;   // 바깥에서 누르기 시작했는지 — 안에서 눌러 밖에서 떼면 닫지 않는다
function place(): void {
  if (!sheet?.open || !opener) return;
  if (innerWidth < 900) return sheet.removeAttribute('style');
  const r = opener.getBoundingClientRect();
  if (r.bottom <= (document.querySelector<HTMLElement>('.top')?.offsetHeight ?? 0) || r.top >= innerHeight) return sheet.close();   // 단추가 머리줄 뒤나 화면 밖으로 나감
  const s = sheetSpot(r, sheet.offsetHeight, innerHeight);
  sheet.style.left = `${s.left}px`; sheet.style.top = `${s.top}px`;
}
function build(): HTMLDialogElement {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const d = document.createElement('dialog'); d.className = 'cal-pick'; d.setAttribute('aria-labelledby', 'cal-pick-h'); d.tabIndex = -1;
  d.innerHTML = '<h2 id="cal-pick-h">어느 캘린더에 담을까요?</h2><p></p><a data-cal="google" target="_blank" rel="noopener"><b>구글 캘린더</b><span></span></a><a data-cal="file"><b>아이폰, 삼성, 아웃룩</b><span></span></a><button type="button">닫기</button>';
  // 닫기와 바깥 누름 — 안쪽 여백을 누르면 과녁은 창 자신이라 자리로 가린다
  d.addEventListener('pointerdown', (e) => { pressed = outside(d, e); });
  d.addEventListener('click', (e) => { if ((e.target as Element).closest('button') || (e.target === d && pressed && outside(d, e))) d.close(); });
  addEventListener('pointerdown', () => { keyed = false; }, true);
  addEventListener('keydown', () => { keyed = true; opener?.classList.remove('quiet'); }, true);
  addEventListener('resize', place); addEventListener('scroll', place, { passive: true });
  d.addEventListener('close', () => {
    if (d.open || !opener) return;   // 닫힘 알림은 늦게 온다 — 그 사이 다시 열었으면 새 창을 건드리지 않는다
    opener.setAttribute('aria-expanded', 'false'); opener.classList.toggle('quiet', !keyed); opener.focus({ preventScroll: true });
  });
  document.body.append(d);
  return d;
}

export function openCalendarSheet(btn: HTMLElement, slug: string, c: CalendarChoice): void {
  const d = (sheet ??= build());
  const g = d.querySelector<HTMLAnchorElement>('[data-cal=google]')!, f = d.querySelector<HTMLAnchorElement>('[data-cal=file]')!;
  d.querySelector('p')!.textContent = keepDate(c.when);
  g.href = c.google; g.querySelector('span')!.textContent = c.googleNote;
  f.href = c.file; f.download = `${slug}.ics`; f.querySelector('span')!.textContent = c.fileNote;
  for (const a of [g, f]) a.dataset.intent = calAddIntent(slug);   // 세는 것은 창을 연 수가 아니라 줄을 누른 수
  g.onclick = () => d.close();
  f.onclick = () => { setTimeout(() => { d.close(); showToast('일정 파일을 받았어요. 열면 담겨요', { gap: 10 }); }); };
  keyed = btn.matches(':focus-visible:not(.quiet)'); opener = btn; pressed = false;
  btn.setAttribute('aria-expanded', 'true');
  const y = scrollY;
  const hold = () => { if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' }); };   // 여는 순간 화면이 움직이면 되돌린 다음에 자리를 잰다
  d.showModal(); hold(); place(); d.focus({ preventScroll: true }); hold();
}
