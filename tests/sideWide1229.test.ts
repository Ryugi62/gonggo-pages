// SPEC §112 AC-112-7 — 좁게 열고 넓혀도 왼쪽 목록이 한 번 그려진다
import { describe, expect, it } from 'vitest';
import { onceWide } from '../src/application/sideList.ts';

/** 폭이 바뀌는 창 흉내 — 진짜 이벤트를 쓴다 */
class Win extends EventTarget {
  constructor(public matches: boolean) { super(); }
  to(wide: boolean) { if (wide !== this.matches) { this.matches = wide; this.dispatchEvent(new Event('change')); } }
}
const run = (start: boolean) => { const w = new Win(start); let n = 0; onceWide(w as unknown as MediaQueryList, () => { n++; }); return { w, n: () => n }; };

describe('왼쪽 같은 주제 목록', () => {
  it('PC 폭으로 열면 바로 한 번', () => { const r = run(true); expect(r.n()).toBe(1); r.w.to(false); r.w.to(true); expect(r.n()).toBe(1); });
  it('좁게 열면 안 그리고, 넓힐 때 한 번만', () => {
    const r = run(false); expect(r.n()).toBe(0);
    r.w.to(true); expect(r.n()).toBe(1);
    r.w.to(false); r.w.to(true); expect(r.n()).toBe(1);
  });
});
