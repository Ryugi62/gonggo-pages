import { describe, it, expect } from 'vitest';
import { dropUnusedCss } from '../src/application/pageCss.ts';
describe('dropUnusedCss (SPEC §66 AC-66-2)', () => {
  const page = (css: string, body = '<p class="sub">가</p>') => `<style>${css}</style>${body}`;
  const css = (h: string) => /<style>(.*?)<\/style>/.exec(h)![1];
  it('쪽에 없는 클래스를 꼭 요구하는 규칙만 뺀다', () => {
    expect(css(dropUnusedCss(page('.sub{color:red}.tile b{x:y}.sub,.tile{a:b}p{c:d}'), ''))).toBe('.sub{color:red}.sub,.tile{a:b}p{c:d}');
  });
  it('스크립트가 나중에 다는 클래스, :not·:has, @media·@keyframes 틀은 지킨다', () => {
    expect(css(dropUnusedCss(page('.acts{a:b}'), "sec.className='acts'"))).toBe('.acts{a:b}');
    expect(css(dropUnusedCss(page('body:not(:has(.tile)) .sub{a:b}body:has(.tile) .sub{c:d}'), ''))).toBe('body:not(:has(.tile)) .sub{a:b}');
    expect(css(dropUnusedCss(page('@media (min-width:9px){.tile{a:b}.sub{c:d}}@keyframes k{from{a:b}to{c:d}}'), ''))).toBe('@media (min-width:9px){.sub{c:d}}@keyframes k{from{a:b}to{c:d}}');
  });
});
