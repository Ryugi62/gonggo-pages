import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
const fixes = readDeadlineFixes('data/deadline-fix.jsonl');
/** 손으로 맞춘 마감의 기대값. 그 뒤 수집이 원문 글을 적어 두고 고친 것(주최가 마감을 옮김, check-deadlines)이면 그날이 맞다 — 근거 없이 바뀌면 그대로 실패한다 */
export function handDeadline(url: string, hand: string, on = '2026-12-24'): string {
  const f = fixes.get(url);
  return f?.deadline && f.quote && f.checkedAt > on ? f.deadline : hand;
}
