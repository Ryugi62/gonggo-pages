import { describe, it, expect } from 'vitest';
import { extractEligibility, sanitizeQuote, noAnswerQuote } from '../src/domain/extract.ts';
import { mergeListings } from '../src/application/mergeListings.ts';
import { readFileSync } from 'node:fs';

const cut = '한국생산기술연구원에서는 시행하는 구축사업(주관: 한국전자기술연구원)';
const whole = '시설농업AI로봇(본사, 공장, 연구소 등) 관련 기업 및 연관기업';
const base = { slug: 'a-1', name: '시설농업 기술지도 수혜기업 모집', category: '지원사업', kind: '지원사업', deadline: null, deadlineTime: null, rolling: true, url: 'https://www.bizinfo.go.kr/x?id=1', organizer: null, prize: null, tags: [], constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false }, clauses: [], aiUse: 'UNSTATED' } as any;

describe('자격 칸은 문장 전체 — 안쪽 「」에서 잘리거나 사업 소개가 앞에 붙지 않는다(12/22)', () => {
  it('안쪽 「법 이름」이 있어도 끝까지 읽는다', () => {
    expect(extractEligibility('자격:「「중소기업기본법」제2조에 따른 중소기업」 · 지역:「부산」')).toBe('「중소기업기본법」제2조에 따른 중소기업');
  });
  it('짝 없는 」 뒤로 문장이 이어지면 끝이 아니다 — 잘린 앞부분을 싣지 않는다', () => {
    expect(extractEligibility('자격:「연구원에서는 구축사업(주관: 연구원)」의 일환으로 공고하오니 바랍니다. ☞ 관련 기업」 · 지역')).toBeNull();
  });
  it('☞ 앞 사업 소개도, ☞ 뒤 지원 내용도 자격이 아니다', () => {
    expect(extractEligibility('자격:「경북도에서는 다음과 같이 공고합니다. ☞ 경북도 내 제조업 중소기업」')).toBe('경북도 내 제조업 중소기업');
    expect(extractEligibility('자격:「도내 중소기업 ※ 자세한 지원대상 공고문 참조 ☞ 군 활용 시험 연구비 지원」')).toBe('도내 중소기업 ※ 자세한 지원대상 공고문 참조');
    expect(sanitizeQuote('☞ 관내 어업인')).toBe('☞ 관내 어업인');
  });
  it('잘린 인용은 싣지 않는다. 길이로 줄인 인용(…)은 잘린 것이 아니다', () => {
    expect(noAnswerQuote('신청대상 - 「벤처기업 육성에 관한 특별법')).toBe(true);
    expect(noAnswerQuote('「수산업법」에 따른 「상법…')).toBe(false);
    expect(sanitizeQuote('※ 자세한 지원대상 공고문 참조')).toBeNull();
    expect(noAnswerQuote('도내 중소기업 ※ 자세한 지원대상 공고문 참조')).toBe(false);
    expect(sanitizeQuote('신청대상 - 「벤처기업 육성에 관한 특별법')).toBeNull();
  });
  it('이미 공개한 공고: 새로 읽은 온전한 자격이 있으면 바꾸고, 없으면 비운다', () => {
    const old = { ...base, eligibilityQuote: `${cut}「구축사업` };
    expect(mergeListings([old], [{ ...base, eligibilityQuote: whole }], [], { keepPrev: true })[0].eligibilityQuote).toBe(whole);
    expect(mergeListings([old], [], [], { keepPrev: true })[0].eligibilityQuote).toBeNull();
    const good = { ...base, eligibilityQuote: '관내 어업인' };
    expect(mergeListings([good], [{ ...base, eligibilityQuote: whole }], [], { keepPrev: true })[0].eligibilityQuote).toBe('관내 어업인');
  });
  it('공개 자료에 잘린 자격·소개가 앞에 붙은 자격 0건', () => {
    const bad = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.filter((l: any) => l.eligibilityQuote && (noAnswerQuote(l.eligibilityQuote) || l.eligibilityQuote.indexOf('☞') > 0));
    expect(bad.map((l: any) => l.slug)).toEqual([]);
  });
});
