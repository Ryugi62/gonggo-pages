import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPrepFrame, type Listing } from '@gonggokok/core';
import { AWARD_CHOICES, CUSTOM_AWARD, AWARD_CUSTOM_MAX, resolveAward, reviewDraft } from '../src/application/awardFlow.ts';

// SPEC §52 빈칸 6 — 수상했어요 → 후기 틀. 뼈대만 만들고 문장은 이용자가 직접 쓴다. 게시는 이용자가 직접.
const L: Listing = {
  slug: 'a', name: 'AI 아이디어 공모전', category: '공모전', deadline: '2026-12-31', deadlineTime: null, rolling: false, url: 'https://ex.org/a',
  organizer: '창원시', prize: null, eligibilityQuote: null,
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null,
};

describe('수상명 선택', () => {
  it('대상·최우수상·우수상·장려상·입선 + 직접 입력', () => {
    expect(AWARD_CHOICES).toEqual(['대상', '최우수상', '우수상', '장려상', '입선', CUSTOM_AWARD]);
    expect(CUSTOM_AWARD).toBe('직접 입력');
  });
  it('고른 수상명이 그대로, 직접 입력은 적은 글(앞뒤 공백 제거·꺾쇠 제거·20자까지)', () => {
    expect(resolveAward('우수상', '')).toBe('우수상');
    expect(resolveAward(CUSTOM_AWARD, '  특별상 <b>  ')).toBe('특별상 b');
    expect(resolveAward(CUSTOM_AWARD, 'ㄱ'.repeat(30))).toHaveLength(AWARD_CUSTOM_MAX);
  });
  it('직접 입력이 비었거나 목록에 없는 값이면 null(복사 비활성)', () => {
    expect(resolveAward(CUSTOM_AWARD, '   ')).toBeNull();
    expect(resolveAward('없는상', '')).toBeNull();
    expect(resolveAward(null, '')).toBeNull();
  });
});

describe('후기 뼈대', () => {
  const f = buildPrepFrame(L, '2026-12-02');
  it('수상명·준비 틀 링크·평가항목별 「직접 적기」 빈칸, 대신 쓰지 않는다', () => {
    const t = reviewDraft(f, '우수상', 'https://gonggo.oaksoo.com');
    expect(t).toContain('우수상 후기');
    expect(t).toContain(`https://gonggo.oaksoo.com/start/frame/?g=${f.slug}`);
    expect((t.match(/직접 적기/g) ?? []).length).toBeGreaterThanOrEqual(f.criteria.length + 3);
  });
  it('slug가 한글·특수문자여도 링크가 인코딩된다', () => {
    const t = reviewDraft({ ...f, slug: '가 나&x' }, '대상', 'https://gonggo.oaksoo.com');
    expect(t).toContain('/start/frame/?g=%EA%B0%80%20%EB%82%98%26x');
  });
});

describe('StartReview 화면 소스', () => {
  const s = readFileSync('src/components/StartReview.astro', 'utf8');
  it('주 행동은 하단 고정 CTA 1개 「후기 틀 복사하기」, 주 색 버튼 클래스 없음', () => {
    expect(s).toContain('후기 틀 복사하기');
    expect(s).not.toContain('btn primary');
  });
  it('게시는 이용자가 직접 — 안내 문장과 외부 게시 연결 없음', () => {
    expect(s).toContain('글은 직접 쓰고 올려요');
    expect(s).not.toMatch(/blog\.naver|tistory|share\.(?:twitter|x)/);
  });
  it('뒤로 = 준비 틀, 이미 연 틀만(잠김이면 열지 않음)', () => {
    expect(s).toContain('openFrame');
    expect(s).toContain('reviewBackOf(');   // 12/08: 뒤로 글자·주소는 awardFlow.reviewBackOf 한 곳(공고 없이 열리면 내 정보)
    expect(readFileSync('src/application/awardFlow.ts', 'utf8')).toContain('/start/frame/?g=');
  });
});

describe('검수 r1·r2 — 블로그에 붙여도 # 기호가 안 남는 평문', () => {
  const f = buildPrepFrame(L, '2026-12-02');
  it('복사본에 # 기호 줄머리가 없고 · 줄머리로 절이 나뉜다(19회차 r1: ■는 체크박스처럼 보였다)', () => {
    const t = reviewDraft(f, '우수상', 'https://gonggo.oaksoo.com');
    expect(t).not.toMatch(/^#/m);
    expect(t).toMatch(/^· 어떤 공모였나/m);
    expect(t.split('\n')[0]).toContain('우수상 후기');
    expect(t).toContain('직접 적기');
  });
});

describe('2회차 r1 — 후기 화면 빈 공간·한 줄 안내', () => {
  const s = readFileSync('src/components/StartReview.astro', 'utf8');
  it('상을 고르기 전에도 흐린 뼈대 미리보기, 안내는 한 줄', () => {
    expect(s).toContain('id="prev-ghost"');
    expect(s).toContain('공고콕은 뼈대만 드려요. 글은 직접 쓰고 올려요.');
    expect(s).not.toContain('올리는 건 직접 해 주세요');
  });
});
