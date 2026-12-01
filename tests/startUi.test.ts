import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// SPEC §50 — 실제 조작 막힘(12/02 walk: 「켜진 버튼 흐림」·체크박스 13px)이 소스에서 다시 생기지 않게
const src = (f: string) => readFileSync(`src/components/${f}`, 'utf8');

describe('§50 화면 소스 규칙', () => {
  it('선택지 입력은 보이는 24px 마크(투명 입력으로 덮지 않는다)', () => {
    const s = src('StartConditions.astro');
    expect(s).toMatch(/\.opt input \{[^}]*appearance: none[^}]*width: 24px/);
    expect(s).not.toMatch(/\.opt input \{[^}]*opacity: 0/);
  });
  it('스크립트가 요소를 만드는 화면(추천·준비 틀)은 전역 스타일', () => {
    expect(src('StartPicks.astro')).toContain('<style is:global>');
    expect(src('StartFrame.astro')).toContain('<style is:global>');
  });
  it('주 색 버튼은 하단 고정 CTA뿐(§18 AC-62)', () => {
    for (const f of ['StartConditions.astro', 'StartPicks.astro', 'StartFrame.astro']) expect(src(f)).not.toContain('btn primary');
  });
});
