// 12/25 글을 받지 않는 공고의 준비 화면(정한모양-글안받는공고-2026-12-24). 판정은 화면이 가진 자료의 draftGate 하나.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { draftView, copyToast, reviewNote, prepLinkLabel, NO_WRITING_NOTE, NO_CRITERIA_NOTE, REVIEW_BAR_NOTE, FRAME_BAR_NOTE, type DraftResult } from '../src/application/draftFlow.ts';
import { teamlessKind } from '../src/domain/teamless.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const NAME = '2027년 1학기 국가장학금 1차 신청';
const err: DraftResult = { kind: 'fallback', reason: 'http_429' };

describe('1 글을 받지 않는 공고는 서버 답과 상관없이 요건 검토', () => {
  it('not_writing이면 서버가 429여도 C, 한 줄은 자격과 제출 서류', () => {
    for (const result of [null, err, { kind: 'fallback', reason: 'network' } as DraftResult]) {
      const v = draftView({ ready: true, name: NAME, allowed: true, gate: 'not_writing', result })!;
      expect(v.state).toBe('C');
      expect(v.note).toBe('자격과 제출 서류를 확인하는 공고예요');
      expect(v.review).toBe(true);
    }
  });
  it('평가항목이 없으면 원문 요건 한 줄', () => {
    const v = draftView({ ready: true, name: NAME, allowed: true, gate: 'no_criteria', result: null })!;
    expect(v.note).toBe(NO_CRITERIA_NOTE);
    expect(v.review).toBe(true);
  });
  it('AI 금지는 그대로 B', () => {
    expect(draftView({ ready: true, name: NAME, allowed: false, gate: 'ai_forbidden', result: null })!.state).toBe('B');
  });
  it('서버가 모르는 새 공고는 줄 없음, 글쓰기 길 그대로', () => {
    const v = draftView({ ready: true, name: NAME, allowed: true, gate: null, result: { kind: 'fallback', reason: 'unknown_slug' } })!;
    expect(v.state).toBe('C'); expect(v.note).toBeNull(); expect(v.review).toBe(false);
  });
  it('초안을 만드는 공고는 M 그대로', () => {
    const v = draftView({ ready: true, name: NAME, allowed: true, gate: null, result: err })!;
    expect(v.state).toBe('M'); expect(v.review).toBe(false);
  });
});

describe('2 글자', () => {
  it('누르는 글자: 요건 검토면 쓰던 초안이 있어도 요건 검토', () => {
    expect(prepLinkLabel(true, true)).toBe('요건 검토');
    expect(prepLinkLabel(true, false)).toBe('요건 검토');
    expect(prepLinkLabel(false, true)).toBe('내 초안 이어 쓰기');
    expect(prepLinkLabel(false, false)).toBe('내 아이디어로 직접 쓰기');
  });
  it('버튼 옆 한 줄과 복사 알림', () => {
    expect(REVIEW_BAR_NOTE).toBe('신청하기 전에 하나씩 확인해 주세요');
    expect(reviewNote(true)).toBe(REVIEW_BAR_NOTE); expect(reviewNote(false)).toBe(FRAME_BAR_NOTE);
    expect(copyToast('틀을 복사했어요.', 'review')).toBe('틀을 복사했어요 · 신청하기 전에 하나씩 확인해 보세요');
  });
  it('초안이 곧 생길 것처럼 읽히는 말은 웹 소스에 없다', () => {
    expect(NO_WRITING_NOTE).not.toContain('초안');
    for (const f of ['src/application/draftFlow.ts', 'src/components/StartFrame.astro']) expect(src(f)).not.toMatch(/draftFailNote|아직 초안이 없어/);
  });
  it('화면은 서버에 묻기 전에 draftGate를 보고, 누르는 글자도 같은 판정(data-gate)', () => {
    const s = src('src/components/StartFrame.astro');
    expect(s).toMatch(/draftGate\(infoL/);
    expect(s).toContain('dataset.gate');
    expect(s).not.toMatch(/forbidden = !!document.getElementById\('title-forbid'\)/);
  });
});

describe('3 팀별로 내는 장학은 팀원 찾기를 둔다', () => {
  const sch = { name: '2026년 동계 대학생 재능봉사 캠프 멘토', category: '장학' } as const;
  it('제출물에 팀별이 있으면 null', () => {
    expect(teamlessKind(sch, { text: '멘토 팀별 프로그램계획서(팀 정보, 주제와 목적)', official: false, notWriting: true })).toBeNull();
    expect(teamlessKind(sch, { text: '5명이 한 팀을 이루어 지원', official: false, notWriting: true })).toBeNull();
  });
  it('부서 이름 팀은 걸리지 않는다', () => {
    for (const t of ['문의: 인재양성팀', '귀농귀촌팀 055-000', '교육지원팀별 안내 없음 장학팀']) expect(teamlessKind({ name: '남원 장학', category: '장학' }, { text: t, official: false, notWriting: true })).toBe('scholarship');
  });
});
