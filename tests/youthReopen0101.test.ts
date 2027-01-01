import { describe, expect, it } from 'vitest';
import { applyDeadlineFix } from '../src/application/deadlineFix.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import type { YouthPolicy } from '../scripts/youth-apply-lib.ts';
import { sameAsFixed, youthAgain, youthOpenFix, youthPastTargets, youthRenewed, youthReopenTargets, youthText, type YouthFix } from '../scripts/youth-reopen-lib.ts';

// SPEC §129 — 1/1 0시에 온통청년이 상시 정책을 모두 마감으로 바꿔 220개가 닫혔다. 다시 받으면 열린다
const today = '2027-01-05', U = 'https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/';
const base = readListings('data/listings.json').listings[0]!;
const mk = (id: string, p: Partial<PublicListing> = {}): PublicListing => ({ ...base, slug: `s${id}`, url: U + id, deadline: null, deadlineTime: null, rolling: false, ...p });
const shut = (id: string, quote: string, text?: string): [string, YouthFix] => [U + id, { url: U + id, reported: null, deadline: null, quote, checkedAt: '2027-01-01', closed: true, ...(text ? { text } : {}) }];
const pol = (p: Partial<YouthPolicy> = {}): YouthPolicy => ({ DOCID: '1', PLCY_NM: 'K-패스', APLY_PRD_SE_CD: '상시', PLCY_EXPLN_CN: '대중교통비를 돌려준다', PLCY_SPRT_CN: '20% 환급', ...p });

describe('§129 온통청년이 다시 받으면 다시 연다', () => {
  it('온통청년의 마감 표시로 닫은 것만 후보다(글 속 날짜, 주최 글, 사람이 닫은 것은 아니다)', () => {
    const ls = [mk('1'), mk('2'), mk('3'), mk('4', { rolling: true }), mk('5', { deadline: '2026-12-31' }), mk('6')];
    const fx = new Map([shut('1', '온통청년 신청기간: 마감'), shut('2', '주관 기관 쪽: 접수기간 2026. 3. 1. ~ 4. 1.'), shut('3', '대학일자리플러스센터운영 — 현재 개인 접수 미확인'), shut('4', '온통청년 신청기간: 마감'), shut('5', '온통청년 신청기간: 마감')]);
    expect(youthReopenTargets(ls, fx).map((l) => l.slug)).toEqual(['s1']);
  });
  it('상시로 바뀌었거나 아직 안 지난 날짜가 붙었을 때만 다시 받는 것이다', () => {
    expect(youthAgain(pol(), today)).toBe('always');
    expect(youthAgain(pol({ APLY_PRD_SE_CD: '마감' }), today)).toBeNull();
    expect(youthAgain(undefined, today)).toBeNull(); // 목록에 없음
    expect(youthAgain(pol({ APLY_PRD_BGNG_YMD: '20270201' }), today)).toBeNull(); // 아직 시작 전
    expect(youthAgain(pol({ APLY_PRD_SE_CD: '진행중', APLY_PRD_BGNG_YMD: '20270101', APLY_PRD_END_YMD: '20270105' }), today)).toBe('dated');
    expect(youthAgain(pol({ APLY_PRD_SE_CD: '진행중', APLY_PRD_END_YMD: '20270104' }), today)).toBeNull();
  });
  it('다시 연 줄을 적으면 상시로 돌아온다', () => {
    const fx = new Map([[U + '1', youthOpenFix(mk('1'), pol(), 'always', today)]]);
    expect(applyDeadlineFix([mk('1')], fx)[0]!.rolling).toBe(true);
    expect(youthReopenTargets([mk('1')], fx)).toEqual([]);
  });
  it('날짜가 붙어 다시 받으면 그 날짜로 열린다', () => {
    const fx = new Map([[U + '1', youthOpenFix(mk('1'), pol({ APLY_PRD_SE_CD: '진행중', APLY_PRD_BGNG_YMD: '20270101', APLY_PRD_END_YMD: '20270630' }), 'dated', today)]]);
    expect(applyDeadlineFix([mk('1')], fx)[0]).toMatchObject({ rolling: false, deadline: '2027-06-30', deadlineTime: null });
  });
  it('적힌 날짜가 지났던 정책도 새 날짜나 상시로 다시 받으면 열리고, 글도 새로 읽는다', () => {
    const l = mk('1', { deadline: '2026-11-30' }), p = pol({ APLY_PRD_SE_CD: '진행중', APLY_PRD_END_YMD: '20270630', PLCY_SPRT_CN: '30% 환급' });
    expect(youthPastTargets([l, mk('2'), mk('3', { deadline: today }), mk('4', { url: 'https://linkareer.com/activity/1', deadline: '2026-11-30' })], today).map((x) => x.slug)).toEqual(['s1']);
    expect(applyDeadlineFix([l], new Map([[l.url, youthOpenFix(l, p, 'dated', today)]]))[0]!.deadline).toBe('2027-06-30');
    expect(applyDeadlineFix([l], new Map([[l.url, youthOpenFix(l, pol(), 'always', today)]]))[0]).toMatchObject({ rolling: true, deadline: null });
    expect(youthRenewed(l, p, undefined)!.lines.join(' ')).toContain('30% 환급');
  });
  it('사람이 더 이른 날로 고친 공고는 온통청년 칸이 그때 그대로면 안 연다', () => {
    const fix = { url: U + '1', reported: '2027-02-28', deadline: '2027-01-02', quote: '기관 글', checkedAt: '2026-12-28' }, p = pol({ APLY_PRD_SE_CD: '진행중', APLY_PRD_END_YMD: '20270228' });
    expect(sameAsFixed(p, fix)).toBe(true);
    expect(sameAsFixed({ ...p, APLY_PRD_END_YMD: '20270630' }, fix)).toBe(false);
    expect(sameAsFixed(pol(), { ...fix, reported: null })).toBe(true);
    expect(sameAsFixed(pol(), undefined)).toBe(false);
  });
  it('글이 그대로면 사람이 고친 것을 지키고, 바뀌었으면 새 글로 옮긴다(주소는 그대로)', () => {
    const old = pol(), l = mk('1', { name: 'K-패스(손으로 고친 이름)' }), fix = shut('1', '온통청년 신청기간: 마감', youthText(old))[1];
    expect(youthRenewed(l, pol({ APLY_PRD_SE_CD: '상시', LAST_MDFCN_DT: '2027-01-04' }), fix)).toBeNull();
    const neu = youthRenewed(l, pol({ PLCY_SPRT_CN: '30% 환급' }), fix)!;
    expect(neu.lines.join(' ')).toContain('30% 환급');
    expect(neu.listing).toMatchObject({ slug: 's1', url: U + '1', name: 'K-패스' });
    expect(youthRenewed(l, pol({ PLCY_SPRT_CN: '30% 환급' }), { ...fix, text: undefined })).toBeNull(); // 닫을 때 글을 모르면 안 건드린다
  });
});
