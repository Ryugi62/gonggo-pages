import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// 12/21 독립 검수 r3: 오늘 마감이고 시각이 지난 공고가 홈 행·상세에서 접수 중으로 남던 문제
describe('마감 시각 판정이 홈 행·상세에 적용', () => {
  it('상세 첫머리의 남은 날은 마감일·시각 속성과 lg 클래스를 가진다', () => {
    const s = readFileSync('src/pages/g/[slug].astro', 'utf8');
    expect(s).toContain('<small class="lg" data-deadline={l.deadline} data-deadline-time={deadlineTimeOf(l.deadlineTime) ?? undefined} data-left>');
  });
  it('분류 목록 행도 시각 속성을 가진다', () => {
    expect(readFileSync('src/components/RowLink.astro', 'utf8')).toContain('data-deadline-time');
  });
});
