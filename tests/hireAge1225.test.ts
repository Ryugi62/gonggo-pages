import { describe, expect, it } from 'vitest';
import { isOpen } from '../src/domain/freshness.ts';
import { parseConstraints } from '../src/domain/eligibility.ts';
import { readListings } from '../src/adapters/listingWriter.ts';

// SPEC §83 AC-83-3 — 뽑을 사람의 나이는 신청하는 회사의 나이 조건이 아니다(12/25 기업마당 시니어인턴십: 만 60세 이상만 낼 수 있다고 나올 뻔)
describe('뽑을 사람의 나이', () => {
  const age = (q: string) => { const c = parseConstraints(q, '참여기업 모집 공고'); return [c.minAge, c.maxAge]; };
  it('회사가 채용하거나 고용할 사람의 나이는 읽지 않는다', () => {
    for (const q of ['만 60세 이상 근로자를 고용할 의사가 있는 4대보험 가입 사업장', '만 60세 이상 채용 의사가 있는 4대보험 가입 사업장 (경비ㆍ미화ㆍ요양보호사 등 가능)', '서울 강남구 소재 만 15~34세 취업애로청년을 정규직으로 신규 채용한 기업', '만 60세 이상(1966년 이전 출생)을 신규 고용하는 4대보험 사업장', '사업 공고일 이후, 유연근무 일자리에 도내에 거주하는 신중년(2026. 1. 1. 기준, 40세~64세)을 신규 채용(예정)인 사업장', '충청북도 청주시 내 만 15세~34세 청년 정규직 채용 및 6개월 이상 고용 유지 기업', '만 60세 이상의 숙련기술보유자(해당 업종 관련 10년 이상 경력을 보유하거나 유관자격증을 보유한 자)를 청년 멘토로 최소 6개월 이상 근로계약을 체결하는 기업'])
      expect(age(q), q).toEqual([null, null]);
  });
  it('신청하는 사람의 나이는 그대로 읽는다', () => {
    expect(age('동래구에 소재하며 18~39세 이하의 청년이 대표로서 1년 이상 사업을 운영하고 있는 기업')).toEqual([18, 39]);
    expect(age('취업 의사가 있는 폐업(예정) 소상공인(만 15세 이상~만 69세 이하)')).toEqual([15, 69]);
    expect(age('만 19~34세 청년 구직자, 고용보험 미가입자')).toEqual([19, 34]);
    expect(age('만 39세 이하 청년 중 중소기업에 채용된 사람')).toEqual([null, 39]);
  });
  it('실린 열린 공고에 뽑을 사람의 나이가 조건으로 남은 곳이 없다', () => {
    const left = readListings('data/listings.json').listings.filter((l) => isOpen(l, '2026-12-25') && l.eligibilityQuote && (l.constraints.minAge || l.constraints.maxAge) && age(l.eligibilityQuote).every((x) => x === null) && /채용|고용|근로계약/.test(l.eligibilityQuote));
    expect(left.map((l) => l.slug)).toEqual([]);
  });
});
