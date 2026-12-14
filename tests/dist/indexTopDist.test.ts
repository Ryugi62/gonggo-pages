import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// 토스 UX 브리프 「4화면 넘는 목록은 맨 위로」 — 대상·분류 목록(IndexPage)이 길면(행 >20) 맨 위로 버튼(12/15 walk 막힘: /t/freshman/ 56화면)
describe('대상 목록 분야 칩(12/15 3차 검수 r1~r3)', () => {
  it('/t/freshman/ 에 분야 칩(≤5, 그 자리 좁히기)과 행의 분야 표식', () => {
    const h = readFileSync('dist/t/freshman/index.html', 'utf8');
    const chips = h.match(/<a [^>]*data-chip [^>]*data-tag="(공모전|해커톤|지원사업|장학|대외활동)"/g) ?? [];
    expect(chips.length).toBeGreaterThan(1);
    expect(chips.length).toBeLessThanOrEqual(5);
    expect(h).toMatch(/data-tags="[^"]*(공모전|대외활동)/);
    expect(h).toContain('[data-chip]'); // 칩 스크립트 실림
    expect(h.indexOf('aria-label="분야로 좁히기"')).toBeLessThan(h.indexOf('class="list-body"')); // 4차 r1: 칩은 결과 위
    expect(h).toContain('href="/t/freshman/cal/"'); // 6차: 머리 글자 단추 → 전체 화면
    expect(h).not.toContain('<summary>캘린더 구독');
  });
});
describe('대상 캘린더 화면(7차 검수)', () => {
  it('3D 이모지 · 위치에 캘린더 구독 · 돌아가기는 뒤로', () => {
    const h = readFileSync('dist/t/freshman/cal/index.html', 'utf8');
    expect(h).toContain('static.toss.im/3d-emojis/u1F4EC.png');
    expect(h).toMatch(/신입생<\/a> › 캘린더 구독/);
    expect(h).toContain('class="bl"'); // 8차: 위쪽 뒤로 꺾쇠(서비스 공통 BackLine)
    expect(h).not.toContain('목록으로 돌아가기'); // 8차: 본문 가운데 돌아가기 행 없음
  });
});
describe('긴 목록 맨 위로', () => {
  it('대상 목록 설명은 제목 바로 아래, 해요체(3차 검수)', () => {
    const h = readFileSync('dist/t/freshman/index.html', 'utf8');
    const i = h.indexOf('대학 1학년도 낼 수 있는 공고를 모았어요');
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(h.indexOf('data-count="list"'));
  });
  it('/t/freshman/ 에 맨 위로 버튼', () => {
    const h = readFileSync('dist/t/freshman/index.html', 'utf8');
    expect(h).toMatch(/class="to-top" aria-label="맨 위로"/);
  });
  it('맨 위로가 마지막 행을 가리지 않는 아래 여백(12/15 검수 2차 r3)', () => {
    const h = readFileSync('dist/t/freshman/index.html', 'utf8');
    expect(h).toMatch(/:has\(\.to-top\)[^}]*padding-bottom:\s*116px/);
  });
});
