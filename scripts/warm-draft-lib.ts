// 초안 캐시 데우기 대상 고르기 — 순수 함수(추천·판정은 받아 쓴다). 실제 호출은 warm-draft.ts.
// 대상 = 질문 3개의 모든 답 조합(core INTAKE_QUESTIONS 5×5×3=75) × 추천 상위 3의 합집합 + 공식 평가항목 공고.
// 사람이 질문에 답하면 보는 카드는 이 합집합 안에 있다 — 캐시에 미리 있으면 5초 조건이 지켜진다.
import { INTAKE_QUESTIONS, type IntakeAnswers } from '@gonggokok/core';

/** 질문 3개의 모든 답 조합 */
export function intakeCombos(): IntakeAnswers[] {
  const [s, i, g] = INTAKE_QUESTIONS;
  const out: IntakeAnswers[] = [];
  for (const a of s.options) for (const b of i.options) for (const c of g.options) out.push({ situation: a.value, interest: b.value, goal: c.value });
  return out;
}

export interface WarmEntry { l: unknown; source?: string }
export interface WarmArgs {
  combos: IntakeAnswers[];
  /** 조합 하나의 추천 상위 slug들(core recommend 상위 3) */
  recommendFn: (answers: IntakeAnswers, index: number) => string[];
  input: Record<string, WarmEntry>;
  /** core draftGate — 값이 있으면(금지·평가항목 없음·급부 지원) 초안을 만들지 않는 공고 */
  gate: (e: never) => string | null;
  /** 이번 실행의 최대 대상 수 — 서버 하루 새 생성 상한(draft.mjs DAILY_CAP) 안 */
  cap: number;
}
export interface WarmTargets { slugs: string[]; fromRecommend: number; fromOfficial: number; distinctRecommended: number }

export function warmTargets({ combos, recommendFn, input, gate, cap }: WarmArgs): WarmTargets {
  const freq = new Map<string, number>();
  combos.forEach((c, i) => { for (const s of recommendFn(c, i)) freq.set(s, (freq.get(s) ?? 0) + 1); });
  const usable = (s: string): boolean => !!input[s] && !gate(input[s] as never);
  const byFreq = (a: [string, number], b: [string, number]): number => b[1] - a[1] || (a[0] < b[0] ? -1 : 1);
  const rec = [...freq.entries()].filter(([s]) => usable(s)).sort(byFreq).map(([s]) => s).slice(0, cap);
  const have = new Set(rec);
  const official = Object.keys(input).filter((s) => input[s].source === '공식' && usable(s) && !have.has(s)).sort().slice(0, Math.max(0, cap - rec.length));
  return { slugs: [...rec, ...official], fromRecommend: rec.length, fromOfficial: official.length, distinctRecommended: freq.size };
}
