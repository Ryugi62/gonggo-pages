// §100 필터 맨 아래 단추: 자료로 세기 전에는 숫자를 쓰지 않는다
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
const page = readFileSync('src/pages/find/filter/index.astro', 'utf8');
const body = readFileSync('src/components/FindFilter.astro', 'utf8');
describe('필터 단추는 세기 전에 숫자를 말하지 않는다(§100)', () => {
  it('AC-100-1: 서버가 그린 첫 글은 고른 조건으로 보기', () => {
    expect(page).toContain("label: '고른 조건으로 보기'");
    expect(page).not.toContain('listings');
  });
  it('AC-100-2: 단추 글을 바꾸는 곳은 센 뒤 한 곳뿐이라 받는 중과 못 받음이 같은 글이다', () => {
    expect(body.match(/apply\.textContent\s*=/g)).toHaveLength(1);
    expect(body).toMatch(/if \(!pool\) return;[\s\S]*apply\.textContent\s*=/);
    expect(body).not.toContain('건수 확인 불가');
  });
});
