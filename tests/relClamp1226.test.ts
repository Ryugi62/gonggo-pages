// 12/26 — 상세 아래 비슷한 공고의 원래 이름은 두 줄(폭 359 이하 세 줄)까지만 보인다(정한모양-비슷한공고제목-2026-12-26)
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { REL_CLAMP_CSS, clampRelNames } from '../src/application/relClamp.ts';

const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
describe('비슷한 공고 이름 줄 수', () => {
  it('넓으면 두 줄, 359 이하만 세 줄 — 상세 아래 목록만 건다', () => {
    const [wide, narrow] = REL_CLAMP_CSS.split('@media');
    expect(wide).toContain('-webkit-line-clamp:2'); expect(narrow).toContain('(max-width:359px)'); expect(narrow).toContain('-webkit-line-clamp:3');
    for (const s of REL_CLAMP_CSS.match(/[^{}]*\.rt b/g)!) expect(s).toContain('.rel[data-rows=rel] .row .rt b');
  });
  it('style 하나를 머리에 단다', () => {
    const added: any[] = [];
    clampRelNames({ createElement: () => ({ textContent: '' }), head: { append: (n: unknown) => added.push(n) } } as any);
    expect(added.map((n) => n.textContent)).toEqual([REL_CLAMP_CSS]);
  });
  it('쪽 HTML에는 싣지 않고 상세 스크립트가 부른다(40KB)', () => {
    expect(src('../src/components/DetailFit.astro')).toMatch(/clampRelNames\(document\)/);
    for (const p of ['../src/pages/g/[slug].astro', '../src/components/RelatedRows.astro', '../src/layouts/Layout.astro']) expect(src(p)).not.toContain('data-rows=rel]');
  });
  it('12/27 읽는 법 쪽은 상세 스크립트가 없어 목록이 있을 때만 같은 CSS를 쪽에 직접 단다', () => {
    const r = src('../src/pages/g/[slug]/read.astro');
    expect(r).toMatch(/import \{ REL_CLAMP_CSS \} from '\.\.\/\.\.\/\.\.\/application\/relClamp\.ts'/);
    expect(r).toMatch(/closed && related\.length > 0 && <style is:inline set:html=\{REL_CLAMP_CSS\} \/>/);
    expect(r).not.toContain('-webkit-line-clamp');
  });
});
