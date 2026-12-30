import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { nothingPicked, FIND_PAGE, type FindQuery } from '../src/application/findFlow.ts';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const q = (o: Partial<FindQuery> = {}): FindQuery & { shown: number } => ({ text: '', chip: 'all', sort: 'prep', due: 'all', shelf: '', shown: FIND_PAGE, ...o } as FindQuery & { shown: number });

describe('AC-110-12 찾기 화면은 첫 화면과 같은 폭', () => {
  it('두 쪽 모두 넓은 틀', () => {
    for (const p of ['src/pages/index.astro', 'src/pages/find/index.astro']) expect(src(p), p).toMatch(/<Layout[^>]*\bwide\b/);
  });
});

describe('AC-110-13 폰에서 차례만 골라도 목록', () => {
  it('폰은 차례를 바꾸면 고른 것이다', () => {
    expect(nothingPicked(q(), true)).toBe(true);
    expect(nothingPicked(q({ sort: 'late' }), true)).toBe(false);
    expect(nothingPicked(q({ sort: 'deadline' as FindQuery['sort'] }), true)).toBe(false);
  });
  it('PC는 전과 같이 첫 주제 목록을 그 차례로 보인다', () => expect(nothingPicked(q({ sort: 'late' }), false)).toBe(true));
  it('다른 조건은 폰과 PC 모두 고른 것이다', () => {
    for (const phone of [true, false]) for (const o of [{ text: '물' }, { shelf: '창업' }, { chip: 'support' }, { due: 'week' }, { topic: 'IT' }, { audience: '대학생' }] as Partial<FindQuery>[])
      expect(nothingPicked(q(o), phone), JSON.stringify(o)).toBe(false);
    expect(nothingPicked(q({ text: '  ' }), true)).toBe(true);
  });
  it('첫 그림 전 스크립트도 폰에서 되살린 차례를 목록으로 연다', () => expect(src('src/components/FindScreen.astro')).toContain("(innerWidth<761&&f.sort&&f.sort!=='prep')"));
});
it('AC-110-12 비교 두 열을 두 화면 모두에 싣는다', () => { expect(src('src/components/FindScreen.astro').includes('@gonggokok/core/preview.css')).toBe(true); });
