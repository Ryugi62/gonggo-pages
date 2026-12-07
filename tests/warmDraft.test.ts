// 초안 캐시 데우기 대상 — 질문 답 전 조합(core INTAKE_QUESTIONS 5×5×3=75) × 추천 상위 3의 합집합 + 공식 평가항목 공고.
// 첫 생성은 시한(4.5초) 언저리라 5초 조건은 캐시가 지킨다 → 사람이 실제로 받을 수 있는 공고를 빠짐없이 먼저 데운다.
import { describe, expect, it } from 'vitest';
import { INTAKE_QUESTIONS } from '@gonggokok/core';
import { intakeCombos, warmTargets } from '../scripts/warm-draft-lib.ts';

describe('intakeCombos', () => {
  it('질문 3개의 모든 답 조합 = 5×5×3 = 75, 전부 서로 다르다', () => {
    const c = intakeCombos();
    expect(INTAKE_QUESTIONS.map((q) => q.options.length)).toEqual([5, 5, 3]);
    expect(c).toHaveLength(75);
    expect(new Set(c.map((x) => `${x.situation}|${x.interest}|${x.goal}`)).size).toBe(75);
  });
});

describe('warmTargets', () => {
  const mk = (slug: string, source: string, forbidden = false) => ({ l: { name: slug, aiUse: forbidden ? 'FORBIDDEN' : 'UNSTATED' }, source, criteria: [{ name: 'a' }] });
  const input: Record<string, ReturnType<typeof mk>> = { r1: mk('r1', '분류 기본'), r2: mk('r2', '분류 기본'), o1: mk('o1', '공식'), o2: mk('o2', '공식'), f1: mk('f1', '공식', true), x: mk('x', '분류 기본') };
  const gate = (e: { l: { aiUse: string } }) => (e.l.aiUse === 'FORBIDDEN' ? 'ai_forbidden' : null);
  const combos = intakeCombos();

  it('추천 상위 3의 합집합 + 공식 공고 — 중복 없이, 금지·입력에 없는 공고 제외, 빈도 높은 순', () => {
    // r1은 모든 조합에, r2는 한 조합에만, 입력에 없는 z·금지 f1도 추천에 뜬다
    const rec = (_c: unknown, i: number) => (i === 0 ? ['r1', 'r2', 'z'] : ['r1', 'f1', 'o1']);
    const t = warmTargets({ combos, recommendFn: rec, input, gate, cap: 100 });
    expect(t.slugs).toEqual(['r1', 'o1', 'r2', 'o2']);
    expect(t.fromRecommend).toBe(3);   // r1·o1·r2 (z 입력 없음, f1 금지)
    expect(t.fromOfficial).toBe(1);    // o2만 추천 밖에서 더해짐
  });
  it('상한(cap)을 넘기지 않는다 — 추천에서 뜬 것이 공식 전용 추가보다 먼저 남는다', () => {
    const t = warmTargets({ combos, recommendFn: () => ['r1', 'r2'], input, gate, cap: 3 });
    expect(t.slugs).toEqual(['r1', 'r2', 'o1']);
    expect(t.slugs).toHaveLength(3);
  });
  it('추천 호출은 조합마다 정확히 1번', () => {
    let n = 0;
    warmTargets({ combos, recommendFn: () => { n++; return []; }, input, gate, cap: 10 });
    expect(n).toBe(75);
  });
});
