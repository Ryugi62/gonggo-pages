// 12/26 디자이너 — 원문 괄호 안쪽 띄어쓰기( 낱말 … 낱말 )에서 닫는 괄호도 앞 낱말과 한 줄. 글자와 띄어쓰기는 그대로
import { describe, it, expect } from 'vitest';
import { keepParts } from '../src/domain/format.ts';

const inl = (s: string) => keepParts(s).filter((p) => p.inline).map((p) => p.text);
describe('닫는 괄호 앞 띄어쓰기는 줄바꿈 자리가 아니다', () => {
  it('영어 두 낱말', () => {
    expect(inl('YESM - Fiscal Pix ( Photography Competition )')).toEqual(['( Photography', 'Competition )']);
    expect(inl('창업경진대회 ( Shark Tank ) 참가자 모집')).toEqual(['( Shark', 'Tank )']);
  });
  it('한 낱말 괄호는 셋이 한 덩어리', () => {
    expect(inl('지원금 ( 원 )')).toEqual(['( 원 )']);
    expect(inl('( 모집대상 ) 청년')).toEqual(['( 모집대상 )']);
    expect(inl('( AI ) 공모')).toEqual(['( AI )']);
  });
  it('한글 여러 낱말과 기호', () => {
    expect(inl('팀 구성 ( 최대 3 인 )')).toEqual(['( 최', '인 )']);
    expect(inl('대상 ( 개인사업자 제외 )')).toEqual(['( 개', '제외 )']);
    expect(inl('주관 ( ㈜ 보니비 )')).toEqual(['( ㈜', '보니비 )']);
  });
  it('띄어쓰기 없는 보통 괄호와 낱말 속 괄호는 그대로', () => {
    expect(inl('모집 공고(FOODEX JAPAN)')).toEqual(['(FOODEX']);
    expect(inl('국제수산박람회(보스턴ㆍ바르셀로나)')).toEqual(['(보']);
  });
  it('긴 영어 낱말은 태그로 가르지 않는다', () => {
    const p = keepParts('대회 ( Global Entrepreneurship )');
    expect(p.map((x) => x.text).join('')).toBe('대회 ( Global Entrepreneurship )');
    expect(p.some((x) => /^[a-z]/.test(x.text) && x.inline)).toBe(false);
  });
  it('글자는 하나도 안 바뀐다', () => {
    for (const s of ['YESM - Fiscal Pix ( Photography Competition )', '( 최대 3 인 )', '( 1,000원 )', 'a ( b ) c ( d e )']) expect(keepParts(s).map((p) => p.text).join('')).toBe(s);
  });
});
