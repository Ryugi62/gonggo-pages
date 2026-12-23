import { describe, it, expect } from 'vitest';
import { devpostEnd, yearSlip as slip, postedDate, unstopRegnEnd, wevityTerm } from '../src/domain/deadlineYear.ts';

import { applyDeadlineFix, deadlineTargets } from '../src/application/deadlineFix.ts';
import { mergeListings } from '../src/application/mergeListings.ts';

const yearSlip = (d: string, t: string, posted?: string) => slip(d, t, { today: '2026-12-22', posted });
// SPEC §65 — 12/22 웹 검수 원문 3건
describe('마감 연도 오기', () => {
  it('시작에만 연도가 있는 기간(Spark-up 1876)', () => expect(yearSlip('2027-11-16', '접수기간 2026.10.21 ~ 2027.11.16 활동혜택 ■ 신청 기간 : 2026. 10. 21.(수) ~ 11. 16.(월) [18:00] 까지')?.deadline).toBe('2026-11-16'));
  it('「접수기간 : 2026. 12. 25까지」(신진작가 대구)', () => expect(yearSlip('2027-12-25', '접수기간 27.12.02 ~ 27.12.25 - 접수기간 : 2026. 12. 25까지 - 전시기간 : 27. 02. 02 ~ 02. 27')?.deadline).toBe('2026-12-25'));
  it('사이트가 그 뒤 고친 칸(PLAY 동두천)', () => expect(yearSlip('2027-10-30', '접수기간 2026-10-01 00:00 ~ 2026-10-30 18:00 참가자격')?.deadline).toBe('2026-10-30'));
  it('해를 넘기는 기간은 그대로', () => expect(yearSlip('2027-01-20', '접수기간 2026.12.20 ~ 1.20')).toBeNull());
  it('같은 월·일이 접수가 아닌 날짜면 그대로', () => {
    expect(yearSlip('2027-01-31', '접수기간 2026.12.01 ~ 2027.01.31 지난 행사 전시기간 : 2026.01.31')).toBeNull();
    expect(yearSlip('2027-02-28', '공고일(2026.02.28) 기준 만 19세')).toBeNull();
  });
  it('원문이 같은 연도면 그대로', () => expect(yearSlip('2027-03-31', '모집기간 2026년 12월 1일 ~ 2027년 3월 31일')).toBeNull());
});

describe('본문 연도가 틀린 글은 고치지 않는다(12/22 전수 대조 3건)', () => {
  it('시작이 끝보다 늦은 기간(LH)', () => expect(yearSlip('2027-01-22', '[접수 기간] 2026.12.14 ~ 2026.01.22')).toBeNull());
  it('12월에 올린 글의 「2026년 2월 15일까지」(생활문예대상)', () => expect(yearSlip('2027-02-15', '접수기간 : 2026년 2월 15일까지', '2026-12-02')).toBeNull());
  it('오늘 등록된 글의 작년 기간(SCC 콩쿠르)', () => {
    const url = 'https://www.contestkorea.com/sub/view.php?int_gbn=1&Txt_bcode=1&str_no=202612220022';
    expect(postedDate(url, '')).toBe('2026-12-22');
    expect(yearSlip('2027-03-03', '접수기간 2025.12.22 ~ 2026.03.03', postedDate(url, '')!)).toBeNull();
  });
  it('올라온 날은 구조화 데이터에서', () => expect(postedDate('https://www.all-con.co.kr/view/contest/1', '"datePublished": "2026-12-02 22:26:00"')).toBe('2026-12-02'));
});

const mk = (slug: string, p: object = {}) => ({
  slug, name: `${slug} 공모전`, category: '공모전', kind: '공모', deadline: '2027-12-25', deadlineTime: null, rolling: false, url: `https://linkareer.com/activity/${slug}`,
  organizer: null, prize: null, eligibilityQuote: null, tags: [], constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false }, clauses: [], aiUse: 'UNSTATED', ...p,
}) as any;
const fix = (l: any, deadline: string, quote = '') => new Map([[l.url, { url: l.url, reported: l.deadline, deadline, quote, checkedAt: '2026-12-22' }]]);

describe('확인한 마감을 자료에 넣는다', () => {
  it('원 사이트 값이 그대로일 때만 고치고, 문장에 시각이 있으면 시각도 맞춘다', () => {
    const l = mk('1', { deadline: '2027-11-16', deadlineTime: '23:59' });
    const f = fix(l, '2026-11-16', '신청 기간 : 2026. 10. 21.(수) ~ 11. 16.(월) [18:00] 까지');
    expect(applyDeadlineFix([l], f)[0]).toMatchObject({ deadline: '2026-11-16', deadlineTime: '18:00' });
    const changed = { ...l, deadline: '2027-03-01' };
    expect(applyDeadlineFix([changed], f)[0]).toBe(changed);
  });
  it('매일 회차(옛 값 유지)에서도 고친 값이 남고 상세 주소는 그대로', () => {
    const l = mk('2'), f = fix(l, '2026-12-25');
    const out = mergeListings(applyDeadlineFix([l], f), applyDeadlineFix([l], f), [], { keepPrev: true });
    expect(out.map((x) => [x.slug, x.deadline])).toEqual([['2', '2026-12-25']]);
  });
  it('대조 대상 = 마감이 먼 열린 공고, 새 공고 먼저, 최근에 본 주소는 뺀다', () => {
    const far = mk('3'), near = mk('4', { deadline: '2027-01-10' }), seen = mk('5'), fresh = mk('6'), roll = mk('7', { rolling: true, deadline: null });
    expect(deadlineTargets([fresh], [far, near, seen, roll], '2026-12-22', 150, new Set([seen.url])).map((x) => x.slug)).toEqual(['6', '3']);
  });
});

describe('위비티 접수기간과 하루 어긋난 마감', () => {
  const u = 'https://www.wevity.com/?c=find&gub=1&gbn=view&ix=112908', t = '후원/협찬 접수기간 2026-12-10 ~ 2027-01-07 D-16 참가조건';
  it('상세 날짜로 맞춘다', () => expect(wevityTerm(u, '2027-01-08', t)?.deadline).toBe('2027-01-07'));
  it('같거나, 크게 다르거나, 다른 사이트면 그대로', () => {
    expect(wevityTerm(u, '2027-01-07', t)).toBeNull();
    expect(wevityTerm(u, '2027-02-07', t)).toBeNull();
    expect(wevityTerm('https://linkareer.com/activity/1', '2027-01-08', t)).toBeNull();
  });
  it('마감이 가까워도 위비티는 대조한다', () => expect(deadlineTargets([], [mk('8', { url: u, deadline: '2026-12-24' })], '2026-12-22', 150, new Set()).length).toBe(1));
});

describe('unstop 신청 마감', () => {
  const u = 'https://unstop.com/competitions/x-1', j = (d: string | null) => JSON.stringify({ data: { competition: { regnRequirements: { end_regn_dt: d } } } });
  it('신청 마감이 더 이르면 그날, 같거나 늦거나 없으면 그대로', () => {
    expect(unstopRegnEnd(u, '2027-01-08', j('2026-11-13T23:59:07+05:30'))?.deadline).toBe('2026-11-13');
    expect(unstopRegnEnd(u, '2027-01-08', j('2027-01-08T23:59:07+05:30'))).toBeNull();
    expect(unstopRegnEnd(u, '2027-01-08', j(null))).toBeNull();
    expect(unstopRegnEnd(u, '2027-01-08', '<html>')).toBeNull();
  });
  it('인도 0시에 닫히면 마지막 날은 하루 앞(12/23: 열린 708쪽 가운데 256쪽)', () => {
    expect(unstopRegnEnd(u, '2026-12-27', j('2026-12-27T00:00:00+05:30'))?.deadline).toBe('2026-12-26');
    expect(unstopRegnEnd(u, '2027-01-01', j('2027-01-01T00:01:00+05:30'))?.deadline).toBe('2026-12-31');
    expect(unstopRegnEnd(u, '2026-12-26', j('2026-12-27T00:00:00+05:30'))).toBeNull();
  });
  it('낮에 닫히면 한국 시각을 함께, 밤이면 날짜만', () => {
    expect(unstopRegnEnd(u, '2027-01-30', j('2026-12-25T12:59:00+05:30'))).toMatchObject({ deadline: '2026-12-25', time: '16:29' });
    expect(unstopRegnEnd(u, '2027-01-30', j('2026-12-25T23:59:00+05:30'))?.time).toBeUndefined();
  });
});

describe('devpost 제출 기간', () => {
  const u = 'https://h-a-r-d-hack-2027.devpost.com/';
  it('끝나는 날과 다르면 그날로 — 미뤄진 대회, 첫날로 적힌 대회, 이미 앞당겨진 대회', () => {
    expect(devpostEnd(u, '2027-01-31', 'Jan 23 - 24, 2027')?.deadline).toBe('2027-01-24');
    expect(devpostEnd(u, '2027-02-14', 'Mar 26 - 28, 2027')?.deadline).toBe('2027-03-28');
    expect(devpostEnd(u, '2027-01-23', 'Feb 06, 2027')?.deadline).toBe('2027-02-06');
    expect(devpostEnd(u, '2027-01-30', 'Jan 30 - 31, 2027')?.deadline).toBe('2027-01-31');
  });
  it('같거나, 한국 시각으로 하루 넘어간 마감이거나, 못 읽는 글이거나, 다른 사이트면 그대로', () => {
    expect(devpostEnd(u, '2026-12-22', 'Oct 27 - Dec 22, 2026')).toBeNull();
    expect(devpostEnd(u, '2027-01-12', 'Nov 11, 2026 - Jan 11, 2027')).toBeNull();
    expect(devpostEnd(u, '2027-01-12', 'Upcoming')).toBeNull();
    expect(devpostEnd('https://unstop.com/x', '2027-01-31', 'Jan 23 - 24, 2027')).toBeNull();
  });
  it('마감이 가까워도 devpost는 대조한다', () => expect(deadlineTargets([], [mk('9', { url: u, deadline: '2026-12-24' })], '2026-12-22', 150, new Set()).length).toBe(1));
});
