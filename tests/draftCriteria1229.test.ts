// §119 저장된 초안 위에도 원문 평가항목 — 정한 글 정한모양-초안기준-2026-12-29 (#8eeb)
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { headingsInQuote } from '../src/application/frameBoard.ts';

const f = readFileSync('src/components/StartFrame.astro', 'utf8');
const draft = f.slice(f.indexOf('<section id="draft"'), f.indexOf('<article id="body"'));

describe('초안 제목이 원문 평가항목과 같은가', () => {
  it('제목이 모두 인용 안에 있으면 같다(띄어쓰기, 부호, 대소문자는 안 본다)', () => {
    expect(headingsInQuote('주제 연관성, 작품성, 전달력, 독창성', ['주제 연관성', '작품성', '전달력', '독창성'])).toBe(true);
    expect(headingsInQuote('Commercial Viability & Monetization Architecture (25%)', ['commercial viability·Monetization Architecture'])).toBe(true);
  });
  it('하나라도 없으면 다르다(상주)', () => {
    expect(headingsInQuote('정체성 및 기획력 배점 30 독창성 배점 10', ['주제 적합성', '독창성'])).toBe(false);
  });
});

describe('초안 화면의 차례', () => {
  it('정보 한 줄, 평가항목, AI 초안 제목, 초안 항목', () => {
    const at = ['id="draft-info"', 'id="draft-kit"', 'id="draft-head"', 'id="draft-full"', 'id="draft-src"'].map((x) => draft.indexOf(x));
    expect(at.every((x) => x > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(draft).toContain('위 평가항목과 제목이 다르면 위쪽에 맞춰 고쳐 주세요.');
  });
  it('인용 칸은 한 벌뿐이다', () => {
    for (const id of ['h-quote', 'src-badge', 'crit-weight', 'quote-en', 'quote', 'quote-more', 'kit-src']) expect(f.split(`id="${id}"`).length, id).toBe(2);
  });
  it('인용이 없으면 두 칸 모두 숨은 채다', () => {
    expect(draft).toMatch(/id="draft-kit"[^>]*hidden/);
    expect(draft).toMatch(/id="draft-head" hidden/);
  });
});
