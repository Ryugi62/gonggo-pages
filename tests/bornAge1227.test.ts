// 12/27 — 나이가 태어난 해로만 적힌 공고(「2008년생 ~ 2016년생」)는 나이 조건 없이 읽혀 30살에게도 맞음이 떴다.
// 접수 해(마감 해, 「2027년 기준」이 있으면 그 해) 기준 만 나이로 읽는다. 생일을 모르니 끝은 넉넉히(가장 늦게 난 해 -1살 ~ 가장 일찍 난 해 그대로).
import { describe, expect, it } from 'vitest';
import { parseConstraints } from '../src/domain/eligibility.ts';
import { matchListing, type Profile } from '../src/domain/match.ts';

const age = (q: string, y: number) => { const c = parseConstraints(q, '', y); return [c.minAge, c.maxAge]; };
const p = (a: number): Profile => ({ age: a, student: false, region: '서울', business: null });

describe('태어난 해로만 적힌 나이', () => {
  it('범위', () => {
    expect(age('- 2008년생 ~ 2016년생 - 성별, 국적 무관', 2026)).toEqual([9, 18]);
    expect(age('2006년 ~ 2017년생 / 성별·국적 무관', 2027)).toEqual([9, 21]);
    expect(age('2007년생 – 2016년생 (성별, 국적 무관)', 2027)).toEqual([10, 20]);
    expect(age('서울/경기지역 대학생, 2002~2007년생', 2026)).toEqual([18, 24]);
    expect(age('2004년생부터 2013년생까지 / 성별, 국적 무관', 2026)).toEqual([12, 22]);
    expect(age('GIRL GROUP PROJECT / 2014 TO 2005 (2005~2014년생, 국적 무관)', 2026)).toEqual([11, 21]);
    expect(age('국내·외 청소년 및 청년(1991. 1. 1. ~ 2011. 12. 31. 출생자)', 2026)).toEqual([14, 35]);
    expect(age('5세(2023년생) ~ 13세(2015년생) 어린이', 2027)).toEqual([3, 13]);
    expect(age('대상: 5세(2023년생) ~ 19세(2009년생) 어린이 및 청소년', 2027)).toEqual([3, 19]);
    expect(age('모집대상 초등6학년(2014년생) ~ 만24세(2002년생) 까지', 2026)).toEqual([11, 24]);
    expect(age('서울·경기 지역 거주자 2002년생~ 2008년생', 2027)).toEqual([18, 25]);
  });
  it('이후·이전', () => {
    expect(age('2007년 이후 출생자 (국적·성별 무관)', 2026)).toEqual([null, 19]);
    expect(age('2009년생 및 이후 출생한 남녀 누구나', 2027)).toEqual([null, 18]);
    expect(age('전국의 만화를 사랑하는 청소년 누구나! (03년 이후 출생자)', 2026)).toEqual([null, 23]);
    expect(age('1981년 이전 출생자', 2026)).toEqual([44, null]);
    expect(age('2013년 1월 1일 이전 출생자', 2027)).toEqual([14, null]);
    expect(age('만 15세 이상 누구나 (2010년생 및 이전 출생자)', 2027)).toEqual([15, null]);
  });
  it('부문 여럿은 모두 합친 폭', () => {
    expect(age('Youth: 2007 - 2013년생 - Junior: 2014 - 2021년생', 2026)).toEqual([4, 19]);
    expect(age('개인(청년부) 2003-2011년생 개인(성인부) 2002년 이전 출생', 2027)).toEqual([15, null]);
    expect(age('성인 2008년생 및 이전 출생자 | 아역 2013년생 ~ 2017년생', 2027)).toEqual([9, null]);
    // 부문 사이가 빈 나이(14~17살)는 모르니 확인 필요, 이어진 부문은 아님
    expect(parseConstraints('성인 2008년생 및 이전 출생자 | 아역 2013년생 ~ 2017년생', '', 2027).unsure).toBe(true);
    expect(parseConstraints('Youth: 2007 - 2013년생 - Junior: 2014 - 2021년생', '', 2026).unsure).toBeUndefined();
    expect(parseConstraints('모집대상 초등6학년(2014년생) ~ 만24세(2002년생) 까지', '', 2026).unsure).toBeUndefined();
    expect(parseConstraints('대상: 5세(2023년생) ~ 19세(2009년생) 어린이', '', 2027).unsure).toBeUndefined();
  });
  it('「2027년 기준」이 적혀 있으면 그 해', () => {
    expect(age('2027년 기준 초등학교 3학년 ~ 고등학교 3학년 (2009년생 ~ 2018년생)', 2026)).toEqual([8, 18]);
  });
  it('세로 적힌 나이가 먼저, 태어난 해는 빈 쪽만', () => {
    expect(age('만 15세 이상 24세 이하(2003년생~2012년생)', 2027)).toEqual([15, 24]);
    expect(age('2008년생 이후 출생 남녀무관 (2026년 기준 19세 이하)', 2026)).toEqual([null, 19]);
  });
  it('읽지 않는 것: 아이 나이, 고용할 사람, 해 없는 출생, 홀로 「까지」', () => {
    expect(age('(사업 대상) 2023년 이후 출생아 - 주민등록지 기준 도내 거주', 2026)).toEqual([null, null]);
    expect(age('만 60세 이상(1966년 이전 출생)을 신규 고용하는 4대보험 사업장', 2026)).toEqual([null, null]);
    expect(age('도내 거주하는 혼인·출생일로부터 1년 이내인 부부', 2026)).toEqual([null, null]);
    expect(age('부산 출생/정주/출향 작가', 2026)).toEqual([null, null]);
    const c = parseConstraints('초등학생에 준하는 나이의 학교밖어린이까지 (2014년생까지)', '', 2026);
    expect([c.minAge, c.maxAge, c.unsure]).toEqual([null, null, true]);
  });
  it('체커: 나이 밖은 안 맞음, 안은 맞음(확인 필요 아님)', () => {
    const c = parseConstraints('서울·경기 지역 거주자 2002년생~ 2008년생', '', 2027);
    expect(c.unsure).toBeUndefined();
    expect(matchListing(c, p(30))).toBe('안 맞음');
    expect(matchListing(c, p(22))).toBe('맞음');
    expect(matchListing(c, { ...p(22), region: '제주' })).toBe('안 맞음');
  });
  it('실린 자료: 태어난 해로만 적힌 열린 공고는 30살에게 안 맞음(나이 위 끝이 있는 것)', async () => {
    const { listings } = JSON.parse((await import('node:fs')).readFileSync('data/listings.json', 'utf8'));
    const SL = ['2026-girl-group-project-8a7d3180', '2026-64de0ab6', '2026-ador-auditio-fd2b1b04', '2026-koz-c4c4eaa6', '2026-pledis-auditio-bd909bd6', '4-6c0bc0e1', '2027-starship-audition-in-korea-17a2817c', '2027-re-sso-3f993794', '2027-pledis-0396961b', 'world-junior-art-competition-90b09471', 'world-children-art-design-contest-195e4eb9', '2027-wakeone-the-land-no-limit-34614aa4', '2027-12-31-189a790d'];
    for (const s of SL) {
      const l = listings.find((x: { slug: string }) => x.slug === s);
      expect(l.constraints.maxAge, s).not.toBeNull();
      expect(matchListing(l.constraints, p(30)), s).toBe('안 맞음');
    }
    for (const s of ['bandai-namco-x-mnet-8ba38879', '1-ai-siadaff-b1b74165', 'g-85919a10']) expect(matchListing(listings.find((x: { slug: string }) => x.slug === s).constraints, p(10)), s).toBe('안 맞음');
  });
  it('검수 막힘 1: 공고명의 부문(대학생)이 잘린 자격 글에 없으면 위 끝을 채우지 않고 확인 필요', () => {
    const q = '청소년 IT학술대회 2027년 기준 초등학교 3학년 ~ 고등학교 3학년 재학생 (2009년생 ~ 2018년생). 대학에 진학한 경우 참가 불가.';
    const c = parseConstraints(q, '2027 동계 청소년 IT학술대회 및 대학생 IT논문경진대회', 2027);
    expect([c.minAge, c.maxAge, c.unsure]).toEqual([8, null, true]);
    expect(matchListing(c, p(25))).toBe('확인 필요');
    // 부문 이름이 글에 있으면 그대로 읽는다
    expect(age('- Youth 부문: 2007년생~2013년생 - Junior 부문: 2014년생~2021년생', 2026)).toEqual([4, 19]);
  });
  it('실린 자료: IT 대회는 대학생 칸까지 8~30, 20·25살 안 맞음 아님, 31살 안 맞음', async () => {
    const { listings } = JSON.parse((await import('node:fs')).readFileSync('data/listings.json', 'utf8'));
    const c = listings.find((x: { slug: string }) => x.slug === '2027-it-it-deb67d5a').constraints;
    expect([c.minAge, c.maxAge]).toEqual([8, 30]);
    for (const a of [10, 20, 25, 30]) expect(matchListing(c, p(a)), String(a)).not.toBe('안 맞음');
    expect(matchListing(c, p(31))).toBe('안 맞음');
  });
});
