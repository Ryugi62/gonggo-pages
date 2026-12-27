// 12/26 — 비슷한 공고가 모두 오늘 마감이면 자정부터 다음 새로 짓기 전까지 줄이 다 숨어 제목만 남았다
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fillRelEmpty, REL_EMPTY } from '../src/application/relEmpty.ts';

const mk = (hidden: boolean[]) => {
  const added: any[] = [];
  const ul: any = { children: hidden.map((h) => ({ hidden: h })), nextElementSibling: null, after: (p: any) => { added.push(p); ul.nextElementSibling = { classList: { contains: (c: string) => p.className.split(' ').includes(c) } }; } };
  const doc = { querySelectorAll: (s: string) => (s === 'ul[data-rows="rel"]' ? [ul] : []), createElement: () => ({ className: '', textContent: '' }) };
  return { doc, added };
};
describe('비슷한 공고 줄이 다 숨으면 없어요 글', () => {
  it('다 숨으면 한 번만 단다', () => {
    const { doc, added } = mk([true, true, true]);
    expect(fillRelEmpty(doc as any, '공모전')).toBe(1); expect(fillRelEmpty(doc as any, '공모전')).toBe(0);
    expect(added[0].textContent).toBe(REL_EMPTY); expect(added[0].className).toBe('sub rel-empty');
  });
  it('하나라도 남으면 안 단다', () => { const { doc, added } = mk([true, false, true]); fillRelEmpty(doc as any, '공모전'); expect(added.length).toBe(0); });
  it('쪽 HTML에는 글을 싣지 않고 상세 스크립트가 부른다(40KB)', () => {
    expect(readFileSync(new URL('../src/pages/g/[slug].astro', import.meta.url), 'utf8')).not.toContain('data-empty="rel"');
    expect(readFileSync(new URL('../src/components/DetailFit.astro', import.meta.url), 'utf8')).toMatch(/fillRelEmpty\(document/);
  });
});
