// SPEC §112 AC-112-7 — 좁게 열고 넓혀도 왼쪽 목록이 한 번 그려진다
import { readFileSync } from 'node:fs';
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

// AC-112-8 — 목록이 보이는 폭과 목록을 받는 폭이 갈리면 빈 칸이 뜨거나 안 보이는 목록을 받는다
describe('왼쪽 목록이 나오는 폭', () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const css = read('public/detail-wide.css');
  const block = (from: string) => css.slice(css.indexOf(from), css.indexOf('\n}', css.indexOf(from)));
  it('보이는 폭과 받는 폭이 모두 1240', () => {
    expect(block('@media (min-width: 1240px) {')).toContain('.sib { display: block; }');
    expect(css.match(/\.sib \{ display: block; \}/g)).toHaveLength(1);
    expect(read('src/application/sideList.ts')).toContain("matchMedia('(min-width: 1240px)')");
  });
  it('1101~1239는 본문과 할 일 288 두 칸, 단추는 기본값', () => {
    expect(css).toContain('@media (min-width: 1101px) and (max-width: 1239px) { .dt { grid-template-columns: minmax(0, 1fr) 288px; gap: 40px; } }');
    expect(css).toContain('@media (min-width: 1240px) and (max-width: 1359px) { .cs {');
  });
});
