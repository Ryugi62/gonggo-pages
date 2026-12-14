import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// 토스 UX 브리프 「4화면 넘는 목록은 맨 위로」 — 대상·분류 목록(IndexPage)이 길면(행 >20) 맨 위로 버튼(12/15 walk 막힘: /t/freshman/ 56화면)
describe('긴 목록 맨 위로', () => {
  it('/t/freshman/ 에 맨 위로 버튼', () => {
    const h = readFileSync('dist/t/freshman/index.html', 'utf8');
    expect(h).toMatch(/class="to-top" aria-label="맨 위로"/);
  });
  it('맨 위로가 마지막 행을 가리지 않는 아래 여백(12/15 검수 2차 r3)', () => {
    const h = readFileSync('dist/t/freshman/index.html', 'utf8');
    expect(h).toMatch(/:has\(\.to-top\)[^}]*padding-bottom:\s*80px/);
  });
});
