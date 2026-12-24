// 화면 아래 알림 하나(components/Toast.astro) — 떠 있는 하단 바가 있으면 그 위 8. 바가 없고 누른 버튼을 알면(PC 준비 화면) 버튼 바로 아래 8, 모르면 아래에서 32. 다시 부르면 시간만 새로 센다.
export const TOAST_MS = 3200;
const GAP = 8;
let timer: ReturnType<typeof setTimeout> | undefined;
let follow: (() => void) | undefined;

type Box = { left: number; top: number; bottom: number; width: number };
/** 버튼에 붙는 자리 — 아래 8, 아래에 자리가 없으면 위 8. wide면 버튼과 같은 폭, 아니면 왼쪽 끝만 맞춘다 */
export function toastSpot(b: Box, height: number, viewH: number, wide: boolean): { left: number; top: number; width: number | null } {
  const below = b.bottom + GAP;
  return { left: b.left, top: below + height + GAP <= viewH ? below : b.top - GAP - height, width: wide ? b.width : null };
}

/** 복사가 막혔을 때의 글 — 마우스를 쓰는 기기에는 길게 누르라고 하지 않는다 */
export function copyFailLine(touch: string, mouse: boolean = matchMedia('(hover: hover) and (pointer: fine)').matches): string {
  return `복사하지 못했어요. ${mouse ? `글을 끌어서 고른 뒤 복사해 주세요${touch.endsWith('.') ? '.' : ''}` : touch}`;
}

/** 상자 버튼에 붙는 알림의 복사 실패 글 — 한 줄에 들어가게 줄인다(§78) */
export function copyFailShort(mouse: boolean = matchMedia('(hover: hover) and (pointer: fine)').matches): string {
  return `복사하지 못했어요. ${mouse ? '글을 끌어서' : '길게 눌러'} 복사해 주세요`;
}

/** at = 누른 버튼, wide = 버튼과 같은 폭으로, short = 버튼에 붙을 때 쓸 짧은 글 */
export function showToast(msg: string, o: { at?: HTMLElement; wide?: boolean; short?: string; ms?: number; gap?: number } = {}): void {
  const t = document.getElementById('toast');
  if (!t) return;
  const stop = () => { if (follow) { removeEventListener('scroll', follow); removeEventListener('resize', follow); follow = undefined; } };
  stop();
  t.removeAttribute('style');
  const bar = [...document.querySelectorAll<HTMLElement>('.cta-bar')].find((b) => b.offsetHeight > 0 && getComputedStyle(b).position === 'fixed');
  const at = bar ? undefined : o.at;
  t.classList.toggle('at-btn', !!at && !!o.wide);
  t.hidden = false;
  t.textContent = at && o.wide && o.short ? o.short : msg;
  if (at) {
    follow = () => {
      const p = toastSpot(at.getBoundingClientRect(), t.offsetHeight, innerHeight, !!o.wide);
      Object.assign(t.style, { left: `${p.left}px`, right: 'auto', bottom: 'auto', top: `${p.top}px`, margin: '0', boxSizing: 'border-box', ...(p.width ? { width: `${p.width}px` } : {}) });
    };
    follow(); follow();   // 폭이 정해진 뒤의 높이로 한 번 더 잰다
    addEventListener('scroll', follow, { passive: true }); addEventListener('resize', follow);
  } else t.style.bottom = bar ? `${bar.offsetHeight + (o.gap ?? GAP)}px` : 'calc(32px + env(safe-area-inset-bottom))';   // 바 높이에 아래 안전 여백이 이미 들어 있다
  clearTimeout(timer);
  timer = setTimeout(() => { t.hidden = true; stop(); }, o.ms ?? TOAST_MS);
}
