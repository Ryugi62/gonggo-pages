import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dropFilledTime, type DeadlineFix } from '../src/application/deadlineFix.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';

// 12/23 검수: 씽굿 접수기간 칸의 23:59는 사이트가 채운 값이다. 제주들불축제·롯데 디자인 챌린지는 공고 글이 18:00인데 화면은 23:59였다.
const url = 'https://www.thinkcontest.com/thinkgood/user/contest/view.do?contest_pk=1';
const run = (p: object = {}, quote?: string) => {
  const l = { url, deadline: '2026-12-28', deadlineTime: '23:59', eligibilityQuote: null, ...p } as any;
  const f = new Map<string, DeadlineFix>(quote ? [[l.url, { url: l.url, reported: l.deadline, deadline: l.deadline, quote, checkedAt: '', time: '23:59' }]] : []);
  return dropFilledTime([l], f)[0]!.deadlineTime;
};
describe('모음 사이트가 채운 23:59는 싣지 않는다', () => {
  it('칸에만 있으면 날짜만 남긴다', () => {
    expect(run({}, '접수방법 이메일 접수기간 2026-12-15 00:00 ~ 2026-12-28 23:59')).toBeNull();
    expect(run()).toBeNull();
    expect(run({ url: 'https://linkareer.com/activity/1' })).toBeNull();
  });
  it('공고 글에 적힌 자정·24시·23:59는 남긴다', () => {
    for (const q of ['접수 마감: 2026. 12. 28.(월) / 23:59까지', '모집기간: 12월 28일(월) 24:00', '신청기한: 12.28 (월) 자정', '~ 12월 28일 23시 59분', '접수 마감일 2026.12.28 (11:59:59pm)', '12월 28일 오후 11시 59분까지']) expect(run({}, q)).toBe('23:59');
    expect(run({ eligibilityQuote: '12월 28일 24시까지 접수' })).toBe('23:59');
  });
  it('다른 시각과 주최가 직접 여는 곳은 건드리지 않는다', () => {
    expect(run({ deadlineTime: '18:00' })).toBe('18:00');
    expect(run({ url: 'https://www.k-startup.go.kr/x' })).toBe('23:59');
  });
  it('실은 자료에도 근거 없는 23:59가 없다', () => {
    const L = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings, F = readDeadlineFixes('data/deadline-fix.jsonl');
    expect(dropFilledTime(L, F).filter((l, i) => l !== L[i]).map((l) => l.slug)).toEqual([]);
  });
});
