import { describe, it, expect } from 'vitest';
import { withFreshmanTag } from '../src/domain/eligibility.ts';
import { TAGS } from '../src/domain/category.ts';
import { tagHeading } from '../src/domain/josa.ts';

const row = (tags: string[], q: string | null, name = '공모전') => ({ name, tags, eligibilityQuote: q }) as never;

describe('신입생 입구(오민성 대조표 18) — 학년 제한 없는 대학생·누구나 공고', () => {
  it('대학생 태그 + 학년 제한 없음 → 신입생 태그', () => {
    expect((withFreshmanTag(row(['대학생'], '전국 대학생 누구나')) as { tags: string[] }).tags).toContain('신입생');
  });
  it('누구나(일반인) 공고는 신입생 입구에 넣지 않는다 — 결혼공제·태교 같은 일반 공고가 섞임(12/15 검수 r1)', () => {
    expect((withFreshmanTag(row(['누구나'], '나이 제한 없음')) as { tags: string[] }).tags).not.toContain('신입생');
  });
  it('한글 없는(해외) 공고는 넣지 않는다(12/15 검수 r2)', () => {
    expect((withFreshmanTag(row(['대학생'], 'All university students', 'IIT Campus Hackathon 2026')) as { tags: string[] }).tags).not.toContain('신입생');
  });
  it('학년 제한·졸업예정·대학원생만이면 아님', () => {
    for (const q of ['대학교 3학년 이상 재학생', '4학년 졸업예정자', '대학원생만 지원 가능', '재학 4학기 이상']) {
      expect((withFreshmanTag(row(['대학생'], q)) as { tags: string[] }).tags).not.toContain('신입생');
    }
  });
  it('초·중·고 대상·창업자 전용은 아님', () => {
    expect((withFreshmanTag(row(['대학생'], '초·중·고등학생 누구나')) as { tags: string[] }).tags).not.toContain('신입생');
    expect((withFreshmanTag(row(['창업자'], '예비창업자')) as { tags: string[] }).tags).not.toContain('신입생');
  });
  it('이미 있으면 두 번 붙이지 않는다', () => {
    expect((withFreshmanTag(row(['대학생', '신입생'], '대학생')) as { tags: string[] }).tags.filter((t) => t === '신입생')).toHaveLength(1);
  });
  it('태그 표에 /t/freshman/ 과 제목', () => {
    expect(TAGS.find((t) => t.slug === 'freshman')?.name).toBe('신입생');
    expect(tagHeading('신입생')).toBe('신입생이 낼 수 있는 공고');
  });
});

describe('신입생은 목록 칩이 아니다(칩 ≤5 유지)', () => {
  it('TAGS의 신입생은 chip:false', () => {
    expect(TAGS.find((t) => t.slug === 'freshman')?.chip).toBe(false);
    expect(TAGS.filter((t) => t.chip !== false)).toHaveLength(4);
  });
});

import { infoRows } from '../src/application/detailFit.ts';
describe('신입생은 자격 줄에 쓰지 않는다(내부 입구 분류)', () => {
  it('infoRows 자격 값에 신입생 없음', () => {
    const rows = infoRows({ deadlineText: null, ddayLabel: null, tags: ['누구나', '신입생'] as never, eligSource: null, prize: null });
    expect(JSON.stringify(rows)).not.toContain('신입생');
  });
});
