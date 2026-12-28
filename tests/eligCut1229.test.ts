// SPEC §120 — 자격 글은 원문 끝까지. 다 실린 글에 「…」를 붙이지 않고, 길어도 문장 가운데서 끊지 않는다.
import { describe, expect, it } from 'vitest';
import { readClauses } from '../src/domain/clause.ts';
import { sanitizeQuote } from '../src/domain/extract.ts';
import { readListings } from '../src/adapters/listingWriter.ts';

const one = (q: string) => readClauses({ name: '이자 지원', note: `「${q}」`, gateQuote: null, gate: null, url: 'https://x.test/a' }).clauses[0]?.quote;

describe('§120 다 실린 글에 말줄임을 붙이지 않는다', () => {
  const whole = [
    '거주지역 충청북도 청주시 상당구, 충청북도 청주시 서원구, 충청북도 청주시 흥덕구, 충청북도 청주시 청원구, 충청북도 충주시, 충청북도 제천시, 충청북도 보은군, 충청북도 옥천군, 충청북도 영동군, 충청북도 단양군',
    '연령 1~6세 · 학력 제한없음 · 취업 제한없음 · ㅇ (사업 대상) 2023년 이후 출생아 - (연령 기준) 1세 ~ 6세 - (소득 기준) 소득무관 - (기타 조건) 주민등록지 기준 도내 거주',
    '아래 자격 요건 중 1개 이상에 해당하는 기업 - 공공기술 보유 기업: 대학, 정부출연연구소에서 이전받아 보유 중인 기업 - 이전 예정 기업: 2026년 12월 내 기술이전을 완료할 예정인 기업',
    '모집 대상: 숏폼 콘텐츠 제작에 관심 있는 누구나 (학력 무관) - 우대 사항: 영어로 원활한 커뮤니케이션이 가능한 분 - 활동 분야: SNS 콘텐츠 제작과 편집 / UGC 크리에이터 부문 참가자',
  ];
  it.each(whole)('%#', (q) => { expect(q.length).toBeGreaterThanOrEqual(90); expect(one(q)).toBe(q); });
  const cut = [
    '신청대상 혁신적 기술 솔루션을 보유한 초기 기술기업으로 아래 요건을 모두 충족하는 법인 ① 설립 3년 이내 기업 또는 기관투자 유치 이력이 없는 설립 5년 미만 기업 ② 투자 전 기업가치(Pre',
    '학력 제한없음 · 취업 제한없음 · <지원대상> ①, ②, ③ 모두 충족 ① 육아휴직자가 신청일 기준 시에 1년 이상 계속하여 주민등록이 되어 있는 경우 ② 육아휴직의 대상 자녀가 신청일 기준 시에 주민등록이 되어 있는',
    '지원대상 우선지원대상기업 사업주로서 출산전후휴가, 유산·사산휴가, 육아휴직 또는 육아기 근로시간 단축을 30일 이상 부여하고 제도 사용 시작일 전 2개월이 되는 날 이후부터 신규로 대체인력을',
    'Representative of a prospective startup who is not a Korean national and must be at least 18 years old and must meet the eligibility criteria outlined in the',
  ];
  it.each(cut)('정말 끊긴 글은 드러낸다 %#', (q) => { expect(q.length).toBeGreaterThanOrEqual(100); expect(one(q)).toBe(`${q}…`); });
});

describe('§120 긴 자격 칸', () => {
  const s = '창원시에 주민등록을 둔 만 19세 이상 39세 이하 청년으로서 중소기업에 다니는 사람입니다. ';
  it('300자가 넘어도 끝까지 싣는다', () => { const q = s.repeat(7).trim(); expect(q.length).toBeGreaterThan(300); expect(sanitizeQuote(q)).toBe(q); });
  it('너무 길면 문장 끝에서 멈추고 가운데를 자르지 않는다', () => { const q = sanitizeQuote(s.repeat(30))!; expect(q.length).toBeLessThanOrEqual(800); expect(q.endsWith('사람입니다.')).toBe(true); });
});

describe('§120 원문과 맞춰 본 공고', () => {
  const by = new Map(readListings('data/listings.json').listings.map((l) => [l.slug, l]));
  const text = (slug: string) => { const l = by.get(slug)!; return [l.eligibilityQuote ?? '', ...l.clauses.filter((c) => c.kind === 'ELIGIBILITY' || c.kind === 'BUSINESS_AGE').map((c) => c.quote)]; };
  it('학자금 이자 지원의 거주지역은 단양군에서 끝난다', () => { expect(text('g-3e6029b3').some((q) => q.endsWith('충청북도 단양군'))).toBe(true); expect(text('g-3e6029b3').some((q) => q.endsWith('…'))).toBe(false); });
  it.each([['2026-e3fca0a7', '신청 제외 대상에 해당하지 않는 경우'], ['g-d47f6cf6', '육아휴직 급여의 지급조건을 충족하는 경우'], ['g-e18c7680', '응급실 내원일로부터 3개월 이내 신청자'], ['g-6a7ece3a', '시설 만기 또는 연장 보호종료'], ['goaero-prize-final-fly-off-herox-78c46033', 'any third-party rights or obligations'], ['nfl-big-data-bowl-2027-8ea18f9b', 'you may not enter the Competition']])('%s 끊긴 뒤가 있다', (slug, tail) => { expect(text(slug)[0]).toContain(tail); });
});
