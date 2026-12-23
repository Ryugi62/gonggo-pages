// 화면 아래 알림 하나(components/Toast.astro) — 떠 있는 하단 바 위 8, 바가 없거나 상자 안에 있으면(PC) 아래에서 32. 다시 부르면 시간만 새로 센다.
export const TOAST_MS = 3200;
let timer: ReturnType<typeof setTimeout> | undefined;

export function showToast(msg: string): void {
  const t = document.getElementById('toast');
  if (!t) return;
  const bar = [...document.querySelectorAll<HTMLElement>('.cta-bar')].find((b) => b.offsetHeight > 0 && getComputedStyle(b).position === 'fixed');
  t.style.bottom = bar ? `${bar.offsetHeight + 8}px` : 'calc(32px + env(safe-area-inset-bottom))';   // 바 높이에 아래 안전 여백이 이미 들어 있다
  t.hidden = false;
  t.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => { t.hidden = true; }, TOAST_MS);
}
