// 12/22 검수 r1 웹 입구 데이터 막힘 4건 중 웹 쪽 3건(제목 자기 끼움·「공모사업 … 멘토 모집」 분류·자격 선택지 목록 인용)
import { describe, it, expect } from 'vitest';
import { scrubTitle } from '../src/domain/titleScrub.ts';
import { refineCategory } from '../src/domain/listingQuality.ts';
import { isOptionListQuote, tidyOptionList } from '../src/domain/quoteScrub.ts';
import { mergeListings } from '../src/application/mergeListings.ts';

const mk = (o: any) => ({
  slug: 's', name: 'x', category: '공모전', kind: '공모', deadline: '2026-12-30', deadlineTime: null, rolling: false,
  url: 'https://x.test/s', organizer: null, prize: null, eligibilityQuote: null, tags: [],
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false }, clauses: [], aiUse: 'UNSTATED', ...o,
}) as any;

describe('제목 자기 끼움 복구', () => {
  it('제목 가운데에 같은 제목이 통째로 끼어든 꼴을 원래 제목으로', () => {
    expect(scrubTitle('CICA 미술관 국제전 “Nature 202CICA 미술관 국제전 “Nature 2027” 공모7” 공모').name).toBe('CICA 미술관 국제전 “Nature 2027” 공모');
  });
  it('정상 제목·반복 낱말 제목은 그대로', () => {
    for (const t of ['CICA 미술관 국제전 “Nature 2027” 공모', '노래 노래 노래 공모전', '아아', 'AI AI 해커톤']) expect(scrubTitle(t).name).toBe(t);
  });
});

describe('「공모사업」 모집 글 분류', () => {
  it('공모사업의 멘토 모집은 대외활동', () => {
    expect(refineCategory('공모전', '2차 사랑의 열매 공모사업 마음한켠 또토링 멘토 모집')).toBe('대외활동');
  });
  it('공모전·작품 모집은 그대로 공모전', () => {
    expect(refineCategory('공모전', '청소년 사진 공모전 작품 모집')).toBe('공모전');
    expect(refineCategory('공모전', '지역 공모사업 아이디어 공모전')).toBe('공모전');
  });
});

describe('자격 선택지 목록 인용', () => {
  it('사이트 대상 선택지를 통째로 옮긴 인용은 자격 인용이 아니다', () => {
    expect(isOptionListQuote('대학생, 대학원생, 일반인, 지역 제한, 기타')).toBe(true);
    expect(isOptionListQuote('어린이 초등학생 중학생 고등학생 동 연령대 청소년 대학생 대학원생 일반인 제한 없음')).toBe(true);
  });
  it('실제 자격 문장·짧은 대상 목록은 그대로', () => {
    expect(isOptionListQuote('대학생, 대학원생, 일반인')).toBe(false);
    expect(isOptionListQuote('대학생, 대학원생, 일반인, 기타')).toBe(false);
    expect(isOptionListQuote('● 참가 자격 - 전 세계의 작가, 학자, 연구자 및 예술가를 대상')).toBe(false);
    expect(isOptionListQuote('전국 대학생 및 대학원생(휴학생 포함), 기타 청년 누구나')).toBe(false);
  });
  it('「제한 없음」 목록은 그 말만, 「지역 제한」이 낀 목록은 버린다', () => {
    expect(tidyOptionList('어린이 초등학생 중학생 고등학생 동 연령대 청소년 대학생 대학원생 일반인 제한 없음')).toBe('제한 없음');
    expect(tidyOptionList('대학생, 대학원생, 일반인, 지역 제한, 기타')).toBeNull();
    expect(tidyOptionList('대학생, 대학원생, 일반인')).toBe('대학생, 대학원생, 일반인');
  });
  it('공개 목록에서 그 인용과 그 인용에서 나온 칩을 함께 뺀다', () => {
    const [l] = mergeListings([], [mk({ eligibilityQuote: '대학생, 대학원생, 일반인, 지역 제한, 기타', tags: ['대학생', '누구나'], constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true } })]);
    expect(l.eligibilityQuote).toBeNull();
    expect(l.tags).toEqual([]);
    expect(l.constraints.open).toBe(false);
  });
});
