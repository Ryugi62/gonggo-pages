// 세 문 통일 U3(SPEC-세문통일 2026-12-07) — 웹 질문은 core 질문 3개 한 벌, 고르면 바로 다음, 글자는 core에서.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { INTAKE_QUESTIONS, intakeToConditions, TAPS_TO_PREP } from '../src/application/startFlow.ts';
import { answersToConditions } from '../src/application/startFlow.ts';

const cond = () => readFileSync('src/components/StartConditions.astro', 'utf8');

describe('U3 질문 3개 — core 한 벌', () => {
  it('화면은 core INTAKE_QUESTIONS를 그린다(질문·선택지 글자를 손으로 쓰지 않는다)', () => {
    const s = cond();
    expect(s).toContain('INTAKE_QUESTIONS.map');
    expect(s).not.toContain('START_STEPS');
    for (const q of INTAKE_QUESTIONS) expect(s).not.toContain(q.title);
  });
  it('「다음」 버튼 없음 — 고르면 바로 다음(첫 화면→준비 누름 ≤6)', () => {
    const s = cond();
    expect(s).not.toContain('id="next"');
    expect(s).toMatch(/setTimeout\(advance, AUTO_ADVANCE_MS, step\)/);
    expect(TAPS_TO_PREP).toBeLessThanOrEqual(6);
  });
  it('빠른 조건·나이·지역 칸은 질문 화면에서 뺀다(화면엔 목적 하나)', () => {
    const s = cond();
    expect(s).not.toContain('LIBERAL_QUICK_HREF');
    expect(s).not.toContain('id="age"');
    expect(s).not.toContain('name="region"');
  });
  it('답은 gk_intake에, 추천 화면이 읽는 gk_start는 같은 조건으로(엔진 한 벌)', () => {
    const s = cond();
    expect(s).toContain("'gk_intake'");
    expect(s).toContain('intakeToConditions(');
    const c = intakeToConditions({ situation: 'student', interest: 'it', business: 'none' });
    const legacy = { status: c.status, field: c.field, goals: c.goals, hours: c.hoursPerWeek, mode: c.mode, region: '', age: '' };
    expect(answersToConditions(legacy)).toEqual(c);
  });
});
