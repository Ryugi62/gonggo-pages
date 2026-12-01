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

describe('§50 검수 2회차 반영 규칙', () => {
  it('지역은 기본 select가 아니라 칩(선택지와 같은 결)', () => {
    const s = src('StartConditions.astro');
    expect(s).not.toContain('<select id="region"');
    expect(s).toContain('name="region"');
  });
  it('무료가 남았으면 버튼에 무료 사용을 적고, 다 쓰면 새 탭이 아니라 잠김 화면으로', () => {
    const s = src('StartPicks.astro');
    expect(s).toContain('무료로 이 틀 보기');
    expect(s).not.toMatch(/fr\.target = '_blank'/);
  });
  it('준비 틀 사용법은 제목 아래 한 줄, 「추천으로」는 스크롤해도 남는다', () => {
    const s = src('StartFrame.astro');
    expect(s).toContain('class="howto"');
    expect(s).toMatch(/\.topline \{ position: sticky;/);
  });
});

describe('§50 검수 3회차 반영 규칙', () => {
  it('추천 위치 복원은 즉시 이동(부드러운 스크롤 중 측정되면 위치를 잃는다 — walk 726→600)', () => {
    expect(src('StartPicks.astro')).toContain("behavior: 'instant'");
  });
  it('지역 칩 선택은 주 색 면이 아니다(주 색은 하단 CTA 하나)', () => {
    expect(src('StartConditions.astro')).not.toMatch(/\.rchip input:checked \+ span \{[^}]*background: var\(--btn\)/);
  });
  it('음수 margin 없음', () => {
    for (const f of ['StartConditions.astro', 'StartPicks.astro', 'StartFrame.astro']) expect(src(f)).not.toMatch(/margin[^;:]*:\s*-\d/);
  });
});
