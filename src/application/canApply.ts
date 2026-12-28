// 상세 「나도 낼 수 있나요」(SPEC §110) — 질문 3개의 첫 답 하나로 판정한다. 판정은 core(fitView → eligibilityEvidence), 여기서는 답을 조건으로 바꾸고 세 말로 옮기기만. 순수.
import { INTAKE_QUESTIONS, intakeToConditions, parseAnswers, type IntakeAnswers } from '@gonggokok/core';
import { fitView, type Listing } from './detailFit.ts';

type Raw = Record<string, unknown>;
const SITUATIONS = INTAKE_QUESTIONS[0].options.map((o) => o.value as string);
/** 저장된 첫 답 — 옛 값 owner는 사업자 */
export const situationOf = (a: Raw): IntakeAnswers['situation'] | null => {
  const v = a.situation === 'owner' ? 'founder' : a.situation;
  return SITUATIONS.includes(v as string) ? (v as IntakeAnswers['situation']) : null;
};
export interface CanView { line: '낼 수 있어요' | '못 내요' | '공고문에서 확인해 주세요'; quote: string | null }
/** quote = 서버가 정한 자격 줄. 원문 자격 문장이 없으면 못 낸다고 하지 않는다(fitView와 같은 규칙) */
export function canApply(l: Listing, a: Raw, quote: string | null): CanView | { line: null; quote: null } {
  const situation = situationOf(a); if (!situation) return { line: null, quote: null };
  const v = fitView(l, intakeToConditions(parseAnswers(a) ?? { situation, interest: 'any', goal: 'prize' }));
  return { line: v.verdict === '맞음' ? '낼 수 있어요' : v.verdict === '안 맞음' && (v.quote || quote) ? '못 내요' : '공고문에서 확인해 주세요', quote: quote ?? v.quote };
}
/** 누른 답을 저장할 꼴로 — 같은 답을 다시 누르면 푼다. 셋이 다 있을 때만 추천 조건(gk_start)이 나온다 */
export function pickSituation(a: Raw, value: string): { intake: Raw; start: object | null } {
  const { situation: _old, business: _b, ...rest } = a, goal = parseAnswers(a)?.goal, off = situationOf(a) === value;
  const intake: Raw = { ...rest, ...(goal ? { goal } : {}), ...(off ? {} : { situation: value }) }, full = parseAnswers(intake);
  if (!full) return { intake, start: null };
  const c = intakeToConditions(full);
  return { intake, start: { status: c.status, field: c.field, goals: c.goals, hours: c.hoursPerWeek, mode: c.mode, region: '', age: '' } };
}
