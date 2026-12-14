import { describe, it, expect } from 'vitest';
import { judgeWeek, type WeeklyMetrics } from '../ops/growthVerdict.ts';

const base: WeeklyMetrics = {
  weekEnd: '2026-12-21',
  supplyAgeDays: 0, newOpen7d: 120,
  webLandings7d: 80, cardViews7d: 60, cardClicks7d: 3, webToAppClicks7d: 3,
  appNew7d: 8, appEnterWeb7d: 2, paywallView7d: 12, strangerPayments: 0,
  googleIndexed: 30,
};
const ASK_WORDS = /물어|확인 요청|결정 필요|사용자에게|사용자 답/;

describe('§62 주간 판정표', () => {
  it('AC-62-1 기준 아래면 미달과 정해진 조치', () => {
    const rows = judgeWeek({ ...base, cardClicks7d: 0 });
    const r = rows.find((x) => x.metric === 'card_ctr')!;
    expect(r.pass).toBe(false);
    expect(r.action).toBe('A5');
  });
  it('AC-62-1 다 통과면 조치 없음', () => {
    const rows = judgeWeek(base);
    expect(rows.filter((x) => x.metric !== 'kill' && !x.pass).map((x) => x.metric)).toEqual([]);
  });
  it('AC-62-2 null이면 잴 수 없음 + 측정 복구', () => {
    const r = judgeWeek({ ...base, googleIndexed: null }).find((x) => x.metric === 'google_indexed')!;
    expect(r.pass).toBeNull();
    expect(r.action).toBe('M1');
  });
  it('AC-62-3 12/27 이후 모르는 사람 결제 0 → 피벗 P1', () => {
    const k = judgeWeek({ ...base, weekEnd: '2026-12-27' }).find((x) => x.metric === 'kill')!;
    expect(k.pass).toBe(false);
    expect(k.action).toBe('P1');
    const before = judgeWeek(base).find((x) => x.metric === 'kill')!;
    expect(before.action).toBeNull();
  });
  it('AC-62-4 조치 문장에 사용자 답 요구 낱말 0', () => {
    const worst: WeeklyMetrics = { weekEnd: '2026-12-27', supplyAgeDays: 5, newOpen7d: 0, webLandings7d: 0, cardViews7d: 0, cardClicks7d: 0, webToAppClicks7d: 0, appNew7d: 0, appEnterWeb7d: 0, paywallView7d: 0, strangerPayments: 0, googleIndexed: null };
    for (const r of judgeWeek(worst)) expect(r.text).not.toMatch(ASK_WORDS);
  });
});
