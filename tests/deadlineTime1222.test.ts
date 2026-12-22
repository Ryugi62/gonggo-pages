import { describe, it, expect } from 'vitest';
import { termTime } from '../src/domain/deadlineYear.ts';
import { applyDeadlineFix, dropForeignTitle } from '../src/application/deadlineFix.ts';
// SPEC §65 — 12/22 채점: 원문에 있는 마감 시각이 화면에 없었다(1919 오디션 12/23 13:00)
describe('termTime', () => {
  const t = (text: string, d = '2026-12-23') => termTime(d, text)?.time ?? null;
  it('접수 기간 끝 날짜 바로 뒤의 시각을 읽는다', () => {
    expect(t('■ 접수기간 2026년 11월 27일 (금) ~ 2026년 12월 23일 (수) 13:00 ■ 제출자료')).toBe('13:00');
    expect(t('신청기간: 2026. 12. 1. ~ 12. 23.(수) 오후 6시까지')).toBe('18:00');
    expect(t('접수 마감 12월 23일 자정')).toBe('23:59');
  });
  it('활동·발표 시각, 시작 시각, 날짜만 있는 칸, 서로 다른 시각은 읽지 않는다', () => {
    expect(t('결과 발표 2026년 12월 23일 14:00')).toBeNull();
    expect(t('현장 접수 2026년 12월 23일 10:00 ~ 17:00')).toBeNull();
    expect(t('접수기간 2026-12-01 00:00 ~ 2026-12-23 00:00')).toBeNull();
    expect(t('접수 2026.12.23 13:00 / 신청 2026.12.23 18:00')).toBeNull();
  });
});
describe('자료 고침', () => {
  const l = { url: 'u', deadline: '2026-12-23', deadlineTime: null, eligibilityQuote: '[경남] 2026년 소상공인 경영대상 시상계획 공고 2026.09.21' } as never;
  it('날짜가 같아도 확인한 시각을 넣는다', () => expect(applyDeadlineFix([l], new Map([['u', { url: 'u', reported: '2026-12-23', deadline: '2026-12-23', quote: 'q', checkedAt: '', time: '13:00' }]]))[0].deadlineTime).toBe('13:00'));
  it('자격 칸의 다른 공고 제목은 비운다', () => {
    expect(dropForeignTitle([l])[0].eligibilityQuote).toBeNull();
    const ok = { eligibilityQuote: '2026년 12월 기준 관내 사업장을 둔 소상공인' } as never;
    expect(dropForeignTitle([ok])[0]).toBe(ok);
  });
});
