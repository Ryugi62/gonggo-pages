import { describe, it, expect } from 'vitest';
import { applyDeadlineFix } from '../src/application/deadlineFix.ts';
import { mergeListings } from '../src/application/mergeListings.ts';

// 12/23 검수: 링커리어 「상시모집」 칸에 올린 날부터 석 달 뒤 날짜가 자동으로 붙어 마감으로 보였고, 지역만 다른 마을기업 공고가 한 대회로 묶여 이른 마감이 옮겨 붙었다.
const mk = (slug: string, p: object = {}) => ({
  slug, name: `${slug} 공모전`, category: '공모전', kind: '공모', deadline: '2027-01-23', deadlineTime: '23:59', rolling: false, url: `https://linkareer.com/activity/${slug}`,
  organizer: null, prize: null, eligibilityQuote: null, tags: [], constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false }, clauses: [], aiUse: 'UNSTATED', ...p,
}) as any;

describe('원문이 상시 모집이면 날짜를 지운다', () => {
  const l = mk('1'), f = new Map([[l.url, { url: l.url, reported: '2027-01-23', deadline: null, quote: '접수기간 2026.10.25 ~ 상시모집', checkedAt: '2026-12-23' }]]);
  it('마감과 시각이 비고 상시가 된다', () => expect(applyDeadlineFix([l], f)[0]).toMatchObject({ deadline: null, deadlineTime: null, rolling: true }));
  it('매일 회차에서 다시 들어와도 상시로 남는다', () => {
    const once = applyDeadlineFix([l], f);
    expect(mergeListings(applyDeadlineFix(once, f), applyDeadlineFix([l], f), [], { keepPrev: true })[0]).toMatchObject({ deadline: null, rolling: true });
  });
});

describe('지역만 다른 공고는 같은 대회 사본이 아니다', () => {
  const name = (r: string) => `[${r}] 2027년 마을기업 모집 공고`;
  it('다른 지역의 이른 마감을 옮기지 않는다', () => {
    const daegu = mk('daegu', { name: name('대구'), deadline: '2026-12-28', deadlineTime: null }), gw = mk('gw', { name: name('강원'), deadline: '2026-12-30', deadlineTime: null });
    expect(mergeListings([daegu, gw], [gw]).find((x) => x.slug === 'gw')!.deadline).toBe('2026-12-30');
  });
  it('같은 지역이거나 지역이 없으면 그대로 이른 날로 맞춘다', () => {
    const old = mk('old', { name: '2027년 마을기업 모집 공고', deadline: '2026-12-28', deadlineTime: null }), now = mk('now', { name: name('강원'), deadline: '2026-12-30', deadlineTime: null });
    expect(mergeListings([old, now], [now]).find((x) => x.slug === 'now')!.deadline).toBe('2026-12-28');
  });
});
