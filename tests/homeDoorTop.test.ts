import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
// 검수 막힘 ②: 홈의 앱 문이 페이지 맨 아래라 모바일에서 닿지 않음 — 목록(FindScreen)보다 위, 옆 칸 안에 둔다
describe('홈 앱 문 위치', () => {
  const home = readFileSync('src/pages/index.astro', 'utf8');
  it('앱 문은 목록보다 위(옆 칸 안)에 있고 한 번만 쓴다', () => {
    const door = home.indexOf('<TossMiniappLink');
    expect(door).toBeGreaterThan(home.indexOf('class="home-side"'));
    expect(door).toBeLessThan(home.indexOf('<FindScreen'));
    expect(home.match(/<TossMiniappLink/g)!.length).toBe(1);
  });
});
