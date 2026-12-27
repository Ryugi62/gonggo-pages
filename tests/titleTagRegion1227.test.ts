// 12/27 #18e6 — 지역이 제목 꼬리표([전남광주])나 「관내·도내」+제목 지역에만 있는 공고가 다른 지역 사람에게 맞음으로 떴다(/check/ 서울 사업자 약 30쪽).
import { describe, expect, it } from 'vitest';
import { parseConstraints } from '../src/domain/eligibility.ts';
import { matchListing, type Profile } from '../src/domain/match.ts';

const who = (region: string | null): Profile => ({ age: 30, student: false, region, business: '사업자' });
const where = (q: string, n: string) => { const c = parseConstraints(q, n); return c.region ?? c.regions ?? null; };

describe('제목 꼬리표·관내로 정해진 지역(#18e6)', () => {
  it('[전남광주] 꼬리표는 제목의 시군구나 자격 글로 전남·광주를 가르고, 못 가르면 둘 다', () => {
    expect(where('참가신청일 현재 관내 소재 중소기업', '[전남광주] 곡성군 2026년 4차 신중년 희망일자리 장려금 지원사업 참여기업 모집 공고')).toBe('전남');
    expect(where('', '[전남광주] 광산구 2026년 임차 소상공인 카드수수료 지원사업 공고')).toBe('광주');
    expect(where('관내 소상공인(전남광주통합특별시 5개자치구, 구 광주광역시)', '[전남광주] 2026년 2차 우수 소상공인 기획전 참여 업체 모집 공고')).toBe('광주');
    expect(where('도내 중소기업', '[전남광주] 2026년 전라남도 중소기업 육성자금 지원계획 3차 변경 공고')).toBe('전남');
    expect(where('광주ㆍ전남통합특별시 소재 중소기업', '[전남광주] 2026년 뷰티 라이브커머스 활성화지원 참여기업 모집 공고')).toEqual(['광주', '전남']);
    expect(where('사업자등록상 여수시에 본사 또는 공장(생산시설)이 소재한 기업', '[전남광주] 여수시 2027년 제28차 세계대표자대회 및 수출상담회 기업 모집 공고')).toBe('전남');
    expect(where('관내 외식업, 이ㆍ미용업, 세탁업 등 개인서비스업소', '[전남광주] 순천시 2026년 착한가격업소 신규 모집 공고')).toBe('전남');
    expect(where('본사ㆍ공장이 전남광주에 소재한 중소기업', '[전남광주] 2026년 해외지사화 지원사업 참여기업 모집 공고')).toEqual(['광주', '전남']);
  });
  it('전국에서 내는 말이 있으면 꼬리표로 좁히지 않는다', () => {
    expect(where('국내ㆍ외 단체관광객 유치 여행사', '[전남광주] 보성군 2026년 단체관광객 유치 인센티브 지원계획 변경 공고')).toBeNull();
    expect(where('연천군 소재 및 연천군으로 이전 예정인 중소ㆍ창업기업', '2026년 연천군 중소기업 육성자금 융자 지원사업 공고')).toBeNull();
    expect(where('도내 청년농업인 및 정착을 희망하는 청년농업인', '2027년 충북 청년농업인 스마트팜 창업 지원사업 공모')).toBeNull();
    expect(where('부천시에 거주하거나 활동하는 19~39세 청년', '2027년 상반기 부천 청년정책체험단 모집')).toBeNull();
    expect(where('관내ㆍ외 DX(디지털전환) 관심 제조기업 등', '2026년 DXㆍAX 컨설팅 지원사업 모집 공고')).toBeNull();
  });
  it('관내·도내 자격은 제목의 시도나 시군 이름으로 지역을 담는다', () => {
    expect(where('도내 소재 사업장을 둔 소상공인(개인사업자)', '강원 2차 소상공인 경영안정자금')).toBe('강원');
    expect(where('지원대상 : 도내 사회적경제기업', '2026년 경남 사회적경제기업 금융(이차보전) 지원사업')).toBe('경남');
    expect(where('시흥시민 또는 시흥 소재 직장인 및 학생', '[시흥시] 2027년 봄편 「쓰담글판」 문안 공모')).toBe('경기');
    // 관내라는 말이 없으면 제목의 지역만으로 좁히지 않는다
    expect(where('대학생, 일반인', '[부천시] 청년정책 카카오톡 알림서비스 「부천청년정보통」신청자 모집')).toBeNull();
  });
  it('다른 지역 사업자는 안 맞음, 같은 지역은 맞음, 지역 비우면 확인 필요', () => {
    const c = parseConstraints('참가신청일 현재 관내 소재 중소기업', '[전남광주] 곡성군 2026년 4차 신중년 희망일자리 장려금 지원사업 참여기업 모집 공고');
    expect(matchListing(c, who('서울'))).toBe('안 맞음');
    expect(matchListing(c, who('광주'))).toBe('안 맞음');
    expect(matchListing(c, who('전남'))).toBe('확인 필요');   // 곡성군 관내라 전남이어도 맞음이라 하지 않는다
    expect(c.unsure).toBe(true);
    const d = parseConstraints('도내 소재 사업장을 둔 소상공인(개인사업자)', '강원 2차 소상공인 경영안정자금');
    expect([matchListing(d, who('강원')), matchListing(d, who('서울'))]).toEqual(['맞음', '안 맞음']);
    // 지역 말고 읽은 조건이 없으면(농업인) 안이어도 확인 필요 — 새로 맞음이 되는 쪽을 만들지 않는다
    const e = parseConstraints('관내 농업인, 농업인단체', '[전남광주] 2027년 농업기술보급 시범사업 신청 공고');
    expect([matchListing(e, who('전남')), matchListing(e, who('서울'))]).toEqual(['확인 필요', '안 맞음']);
    expect(matchListing(c, who(null))).toBe('확인 필요');
  });
  it('실린 자료의 두 예도 지역을 담는다', async () => {
    const { listings } = JSON.parse((await import('node:fs')).readFileSync('data/listings.json', 'utf8'));
    for (const [s, r] of [['2026-4-e267c006', '전남'], ['2026-3c65bc99', '광주']] as const) {
      const l = listings.find((x: { slug: string }) => x.slug === s);
      expect(l.constraints.region, s).toBe(r);
      expect(l.constraints.unsure, s).toBe(true);
      expect(matchListing(l.constraints, who('서울')), s).toBe('안 맞음');
    }
  });
});
it('장비별 전국 신청과 강원 이전 예정은 서울 사업자도 확인 필요', () => {
  for (const [q,n] of [['3D시제품제작장비 (프리미엄) : 전국 기업 및 기관, 대학 등 사업자등록증 보유대상','[인천] 시제품제작 장비 공동활용'],['강원지역 내 주사업장(본사/지사/공장) 보유 및 이전 예정기업','[강원] 투자이음']]) {
    expect(matchListing(parseConstraints(q,n),who('서울'))).toBe('확인 필요');
  }
});
it.each([['담양군, 화순군, 무안군','전남'], ['충북 청주시, 증평군, 진천군, 옥천군, 영동군, 보은군, 괴산군','충북']])('참여가능 지역이 일부 시군이면 도 안에서도 확인 필요 %s', (places, region) => {
  const c = parseConstraints(`참여가능 지역 : ${places}`, '[전남광주] 참여기업 모집');
  expect(c).toMatchObject({ region, unsure: true });
});
it('관할구역이 일부 시군구인 도약장려금', async () => {
  const { confirmElig } = await import('../src/domain/eligConfirm.ts');
  const l = JSON.parse((await import('node:fs')).readFileSync('data/listings.json','utf8')).listings.find((x: {slug:string}) => x.slug === '2026-db249987');
  const lines = ['관할구역 : 대구광역시 서구, 달서구, 달성군, 남구, 경상북도 칠곡군(석적 3공단 제외), 고령군, 성주군'];
  const c = confirmElig({...l, constraints:parseConstraints(l.eligibilityQuote,l.name)}, [], null, lines).constraints;
  expect(['대구','경북','서울',null].map(r => matchListing(c,who(r)))).toEqual(['확인 필요','확인 필요','안 맞음','확인 필요']);
});
