import { describe, expect, it } from 'vitest';
import { untimedKstartup } from '../scripts/kstartup-time.ts';
import { termTime } from '../src/domain/deadlineYear.ts';
import type { PublicListing } from '../src/domain/listing.ts';

const ks = (n: number) => `https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=${n}`;
const mk = (n: number, o: Partial<PublicListing> = {}) => ({ slug: `${n}`, url: ks(n), deadline: '2027-01-13', deadlineTime: null, rolling: false, ...o }) as PublicListing;
const T = '2026-12-27', ids = (x: PublicListing[]) => x.map((l) => l.slug);

describe('K-Startup 마감 시각(§97)', () => {
  it('마감이 가까워도 시각을 모르면 연다. 새 공고도', () => expect(ids(untimedKstartup([mk(2)], [mk(1)], T))).toEqual(['1', '2']));
  it('같은 날짜와 시각으로 실린 공고는 새 줄에 시각이 없어도 다시 안 연다', () => expect(untimedKstartup([mk(1)], [mk(1, { deadlineTime: '17:00' })], T)).toEqual([]));
  it('날짜가 바뀐 공고는 다시 연다', () => expect(ids(untimedKstartup([mk(1, { deadline: '2027-01-20' })], [mk(1, { deadlineTime: '17:00' })], T))).toEqual(['1']));
  it('끝난 공고, 상시, 다른 사이트, 이미 고른 주소는 뺀다', () => expect(untimedKstartup([], [mk(1, { deadline: '2026-12-26' }), mk(2, { rolling: true }), mk(3, { url: 'https://unstop.com/x' }), mk(4)], T, new Set([ks(4)]))).toEqual([]));
  it('신청기간 칸의 시각을 읽고 00:00은 싣지 않는다', () => {
    const t = (end: string) => termTime('2027-01-13', `접수기간 2026-12-24 ~ 2027-01-13 ${end} 주관기관명 가 신청방법 및 대상 신청기간 2026.12.24(목) 00:00 ~ 2027.01.13(수) ${end} 까지`)?.time ?? null;
    expect([t('17:00'), t('09:00'), t('23:59'), t('00:00')]).toEqual(['17:00', '09:00', '23:59', null]);
  });
});
