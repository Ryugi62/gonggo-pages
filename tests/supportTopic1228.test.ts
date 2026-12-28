// SPEC §106 지원사업 주제 묶음 — 12/28에 열린 1,182건을 하나씩 읽고 정한 표
import { describe, it, expect } from 'vitest';
import { bundleItems, bundlesOf } from '../src/domain/bundle.ts';
import { isHousing, isJob, isSmallBiz, isStartup } from '../src/domain/supportTopic.ts';
const L = (name: string, tags: string[] = [], eligibilityQuote: string | null = null) => ({ name, tags, eligibilityQuote }) as never;
const FIRM = ['창업자'];
describe('AC-106-2·3 고르는 규칙', () => {
  it('월세와 주거: 사람이 받는 것만', () => {
    for (const n of ['[강원] 2026년 청년 주거비 지원사업', '제주 청년 희망충전 월세 지원', '전세보증금반환보증 보증료 지원', '[인천] 천원 복비(주택 중개보수 지원)', '태안 청년 이사비 지원', '[충남] 청년단기숙소 지원사업']) expect(isHousing(L(n)), n).toBe(true);
    for (const n of ['[경북] 경산시 2026년 중소기업 기숙사 임차비 지원사업 참가기업 모집 공고', '[충북] 2026년 2차 기숙사임차비지원사업 참여기업 추가모집 공고']) { expect(isHousing(L(n, FIRM)), n).toBe(false); expect(isHousing(L(n)), n).toBe(false); }
    for (const n of ['2026년 가족돌봄청(소)년 홈케어쉼표(주거환경개선)', '기술거래 중개 지원', '전세버스 기사 지원']) expect(isHousing(L(n)), n).toBe(false);
  });
  it('취업과 면접: 뽑는 회사 몫은 뺀다', () => {
    for (const n of ['[전북] 청년 면접 정장 대여사업', '[광주] 청청플랫폼 활력옷장', '[남구] 증명사진 무료 지원', '국민취업지원제도 (Ⅰ유형 구직촉진수당)', '화순군 청년 자격증 응시료 지원사업']) expect(isJob(L(n)), n).toBe(true);
    expect(isJob(L('2026년 기업인력애로센터 활용 취업지원 사업 구인기업 및 구직자 모집 공고', FIRM))).toBe(true);
    for (const n of ['2026년 청년일자리도약장려금', '2026년 현장실습 훈련(시니어인턴십) 지원사업 공고(아이피시)', '홍성형일자리 군민채용제', '삼척형 일자리 안심공제', '2027년 미래내일 일경험(인턴형) 참여기업 모집 공고', '부산청년 잡(JOB)매칭 인턴사업', '부산청년 글로벌 잡(JOB) 챌린지 프로젝트']) expect(isJob(L(n)), n).toBe(false);
  });
  it('창업: 창업하는 사람이 내는 것만', () => {
    for (const n of ['2026 팁스(TIPS) 창업기업 지원', 'AWS Activate Founders', 'Microsoft for Startups Founders Hub', '앤틀러코리아 인셉션 프로그램 9기 모집']) expect(isStartup(L(n)), n).toBe(true);
    expect(isStartup(L('농식품 크라우드펀딩 지원사업 공고', FIRM, '창업 7년 이내 농식품 기업 또는 예비창업자'))).toBe(true);
    for (const n of ['2027년 제조 창업 활성화 지원사업 주관기관 모집 공고', '2027년 「모두의 창업 프로젝트」 멘토기관 모집 수정공고', '2026년 스타트업 법률 및 규제애로 해소 유공 포상 후보자 모집 공고', '화성동탄2 인큐베이팅센터 상가 임대공급 선착순 수의계약 공고(정착,창업형)', '2026년 중앙부처 및 지자체 창업지원사업 통합공고', '2027년 중앙부처 및 지방정부 창업지원사업 통합공고']) expect(isStartup(L(n)), n).toBe(false);
    expect(isStartup(L('대체인력·업무분담 지원금', [], '학력 제한없음 · 취업 재직자, (예비)창업자, 영농종사자'))).toBe(false);   // 온통청년 취업 칸은 고른 것이 아니라 모두 켠 것
  });
  it('소상공인: 이름이나 자격 문장이 소상공인만 말할 때', () => {
    for (const n of ['[강원] 속초시 2026년 소상공인 특례보증 지원 계획 공고', '[전북] 2026년 자영업자 사회보험료 지원 모집 공고', '[전북] 김제시 2026년 착한가격업소 신규 지정 모집 공고']) expect(isSmallBiz(L(n)), n).toBe(true);
    expect(isSmallBiz(L('우리동네 크라우드펀딩', FIRM, '｢소상공인기본법｣ 제2조에 따른 소상공인'))).toBe(true);
    expect(isSmallBiz(L('면세장 참여기업 모집', FIRM, '중소기업 또는 소상공인'))).toBe(false);
    expect(isSmallBiz(L('[경기] 부천시 2026년 골목형상점가 지정 모집 공고', FIRM, '상인회가 결성되어 있는 소상공인 상권 공동체'))).toBe(false);
  });
});
describe('AC-106-4 합치지 않는다', () => {
  const housing = bundlesOf('support').find((b) => b.slug === 'housing')!;
  const row = (name: string, category = '지원사업') => ({ ...(L(name) as object), category, deadline: null, organizer: '국토교통부', url: 'https://a.kr/' }) as never;
  it('지역만 다른 같은 이름은 모두 남고, 다른 분류는 안 들어온다', () => {
    const rows = [row('부산 전세보증금 반환보증 보증료 지원'), row('울산 전세보증금 반환보증 보증료 지원'), row('주거 공모전', '공모전')];
    expect(bundleItems(rows, housing, () => 0)).toEqual(rows.slice(0, 2));
  });
});
