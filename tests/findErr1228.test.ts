// §104 목록을 못 받아도 고른 조건은 보인다 — 화면 스크립트의 짜임(움직임은 scripts/find-err-e2e.mjs)
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/components/FindScreen.astro', import.meta.url), 'utf8');
const count = (s: string) => src.split(s).length - 1;
describe('AC-104-1 조건 표시는 한 곳에서, 자료를 기다리지 않고 그린다', () => {
  it('칩과 필터 숫자를 그리는 줄은 하나', () => {
    for (const s of ["$('flt-badge')", "appliedChip(st)", "facetLabel(st)", "$('soon-chip').hidden ="]) expect(count(s), s).toBe(1);
  });
  it('처음 받기 전에 한 번 그린다', () => {
    const first = src.search(/^  paintPicks\(\);/m);
    expect(first).toBeGreaterThan(0); expect(first).toBeLessThan(src.indexOf('  async function load()'));
  });
});
describe('AC-104-2 목록 없이 바꿔도 저장한다', () => {
  it('자료가 있을 때만 바꾸는 누름이 없다', () => { expect(count('touched = true; if (pool) apply()')).toBe(0); });
  it('스크롤 저장은 되살린 뒤에만', () => { expect(src).toContain('const save = () => { if (!ready) return; store(window.scrollY); };'); });
});
describe('AC-104-4 칩 줄 자리', () => {
  it('첫 그림 전 스크립트는 자리만 비우고, 그릴 때 걷는다', () => { expect(count("c.classList.add('pre')")).toBe(1); expect(count("$('facet-clear').classList.remove('pre')")).toBe(1); });
});
