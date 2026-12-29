// §119 저장된 초안 위에도 원문 평가항목 — 정한 글 정한모양-초안기준-2026-12-29 (#8eeb)
import { describe, it, expect } from 'vitest';
import { headingsInQuote } from '../src/application/frameBoard.ts';

describe('초안 제목이 원문 평가항목과 같은가', () => {
  it('제목이 모두 인용 안에 있으면 같다(띄어쓰기, 부호, 대소문자는 안 본다)', () => {
    expect(headingsInQuote('주제 연관성, 작품성, 전달력, 독창성', ['주제 연관성', '작품성', '전달력', '독창성'])).toBe(true);
    expect(headingsInQuote('Commercial Viability & Monetization Architecture (25%)', ['commercial viability·Monetization Architecture'])).toBe(true);
  });
  it('하나라도 없으면 다르다(상주)', () => {
    expect(headingsInQuote('정체성 및 기획력 배점 30 독창성 배점 10', ['주제 적합성', '독창성'])).toBe(false);
  });
});
