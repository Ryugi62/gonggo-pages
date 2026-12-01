import { describe, it, expect } from 'vitest';
import { EXTRA_TAGS, extraTagNames, extraTagSlugs, abroadNotes } from '../src/application/abroadFilter.ts';

const L = (name: string, eligibilityQuote: string | null = null) => ({ name, eligibilityQuote, category: '공모전' as const });

describe('해외 필터 — 판단은 공용 core, 웹은 이름·주소 이음만', () => {
  it('칩 3개: 해외 · 교환학생에 좋아요 · 해외취업에 좋아요 (slug는 주소용 소문자)', () => {
    expect(EXTRA_TAGS.map((t) => t.name)).toEqual(['해외', '교환학생에 좋아요', '해외취업에 좋아요']);
    for (const t of EXTRA_TAGS) expect(t.slug).toMatch(/^[a-z0-9-]+$/);
  });
  it('해외 대회는 「해외」 이름이 붙고, 국내 대회는 빈 배열', () => {
    expect(extraTagNames(L('2026 글로벌 AI 해커톤'))).toContain('해외');
    expect(extraTagNames(L('대학생 데이터 분석 공모전', '대학생 누구나'))).toEqual([]);
  });
  it('해외인턴은 「해외」+「해외취업에 좋아요」, 슬러그도 같은 순서', () => {
    const l = L('2027년 [미국/영국] 마케팅 해외인턴', '대학생, 휴학생');
    expect(extraTagNames(l)).toEqual(['해외', '해외취업에 좋아요']);
    expect(extraTagSlugs(l)).toEqual(['abroad', 'abroad-job']);
  });
  it('상세용 근거 줄: 태그마다 근거 낱말과 인용', () => {
    const n = abroadNotes(L('2027년 [미국/영국] 마케팅 해외인턴', '대학생, 휴학생'));
    expect(n[0].tag).toBe('해외취업에 좋아요');
    expect(n[0].quote).toContain('해외인턴');
  });
});
