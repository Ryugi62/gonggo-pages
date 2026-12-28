// SPEC §105 — 매일 회차가 온통청년을 받아, 지금 신청할 수 있는 정책만 싣는다. 글은 모두 12/28 온통청년 목록의 실제 정책이다
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { judgeApply, nearName, readConfirmed, readPage, shutTwin, type YouthPolicy } from '../scripts/youth-apply-lib.ts';
import { already, placed, sameYouth, youthFields } from '../scripts/youth-fields.ts';
import { dropNoApply, stillKnown } from '../scripts/youth-apply.ts';
import { applyEnds, notYet, readShut, shutOn, stillShut } from '../scripts/youth-shut-lib.ts';
import { youthTermPast } from '../scripts/rolling-closed-lib.ts';
import type { PublicListing } from '../src/domain/listing.ts';

const DAY = '2026-12-28';
const kind = (PLCY_NM: string, PLCY_APLY_MTHD_CN: string, more: Partial<YouthPolicy> = {}, pages: string[] = []) =>
  judgeApply({ PLCY_NM, APLY_PRD_SE_CD: '상시', PLCY_APLY_MTHD_CN, ...more } as YouthPolicy, pages, DAY).kind;

describe('AC-105-2 신청할 것이 없는 사업은 싣지 않는다', () => {
  it.each([
    ['군복무 청년 상해보험', '본인 직접 청구(메리츠화재해상보험주식회사)'],
    ['서산시 군복무 청년 상해보험 가입', '전용 콜센터 신청'],
    ['태안 사회복무요원 보상 및 배상책임 보험', '태안군 소속 사회복무요원 자동 가입'],
    ['서산시 청년정책네트워크 구성·운영', '신청기간 내 서류 제출(이메일, 방문)'],
    ['공주시 청년네트워크 운영', '모집 공고시 신청서 제출'],
    ['청년정책참여단 구성 및 운영', '온라인 및 전화 접수'],
    ['진주시 청년온라인플랫폼 운영', ''],
  ])('%s', (n, m) => expect(kind(n, m)).not.toBe('open'));
});
describe('AC-105-3 끝났거나 아직 안 받는 것은 싣지 않는다', () => {
  it('사업 기간이 지난 상시 정책', () => expect(kind('제4회 은평 청년 모임 지원', '구청 홈페이지 온라인 신청', { BIZ_PRD_END_YMD: '20260919' })).toBe('ended'));
  it('신청 방법 글의 접수 기간이 지난 것', () => expect(kind('[남구] 증명사진 무료지원', '1) 신청 및 접수 - 신청기간: 2026. 7. 27. ~ 2026. 12. 18. - 신청방법: 방문 또는 이메일 신청')).toBe('ended'));
  it('행사 날이 지난 것', () => expect(kind('미혼남녀 만남 지원', '○ 행사안내 - 개최일시 : 2025. 12. 6.(토) 15:00~21:00 ○ 홈페이지 신청')).toBe('ended'));
  it('접수 기간이 남은 것은 싣는다', () => expect(kind('삼척중앙시장 청년몰 청년상인 수시모집', '◦ (신청서접수) 2026. 8. 31.(월) ~ 12. 31.(목) ◦ (신청방법) 이메일 신청, 방문 및 등기우편 접수')).toBe('open'));
  it.each([
    ['부산 신진예술인 육성 지원', '부산문화회관 홈페이지 공모 확인 후 지원'],
    ['진안군 청년쉐어하우스 월랑 입주 지원', '모집 공고에 따라 입주신청서 및 구비서류를 진안군 청년센터에 제출'],
    ['청년보좌역제도 내실화', '25개 중앙행정기관 누리집을 통해 채용 공모 시 신청'],
    ['지역관광 역량강화', '대구광역시관광협회 온라인 신청 또는 이메일 접수 ※ 누리집 내 별도 안내 예정'],
    ['청년 생애 첫 국민연금 보험료 지원', '신청 사이트 참조'],
    ['2026 여수시 청년거리문화한마당 문수대통 시즌2', '○ 온라인 사전 접수 ○ 당일 현장 접수'],
    ['[무료] 요가, 필라테스 강습', 'https://naver.me/FwG21V3I'],
  ])('%s', (n, m) => expect(kind(n, m)).not.toBe('open'));
});
describe('AC-105-4 개인이 내는 것이 아니거나 내는 곳을 알 수 없으면 싣지 않는다', () => {
  it.each([
    ['서산시 전입 대학생 생활안정 지원', '신청 접수(공문 등) 후, 지원'],
    ['산업단지 정주여건 개선사업', '과제발굴(시·군) → 계획제출(시·군→도)'],
    ['안성시 특성화고 진로캠프', '1) 안성시 관내 특성화고 수요조사 2)신청접수 3) 학교별 맞춤 진로캠프 운영'],
    ['지역혁신중심 대학지원체계(RISE) 추진', '(온라인)전자공문 및 UniAll 시스템, (오프라인)우편 접수'],
    ['청년 셰어하우스', '입주신청서 제출'],
    ['청년 구직활동 지원사업', '선착순 지원'],
    ['청년 취업역량강화 지원사업', '프로그램 개별 신청'],
  ])('%s', (n, m) => expect(kind(n, m)).not.toBe('open'));
});
describe('AC-105-5 신청하는 곳과 길이 적힌 것은 싣는다', () => {
  it.each([
    ['신생아 특례 구입·전세대출', '주택 기금 대출 취급 은행(우리·국민·농협·신한·하나은행 등 5개) 통해 신청'],
    ['진주시 청년 면접정장 대여사업', '온라인 신청(진주시 청년온라인플랫폼) → 담당자 검토(승인·반려) → 업체 방문(피팅·대여) → 정장반납'],
    ['전입 청년 웰컴박스 지원사업', "'익산청년시청 건물' 방문하여 신청서 제출 후 희망 웰컴 박스 수령 ※ 자세한 사항은 공고문 참조"],
    ['전세보증금반환보증 보증료 지원', '○ 신청방법 : 시·군·구청 또는 주민센터에 방문 접수 혹은 온라인(안심전세포털 또는 정부24) 접수'],
    ['태안 청년 이사비 지원', '신속허가과 방문신청'],
    ['청년도전지원사업', '고용24 홈페이지를 통한 온러인 등 신청'],
    ['서귀포시 취업준비 청년 자격증 등 응시료 지원사업', '서귀포시청 홈페이지 → 배너 → 응시료 지원사업 신청 접수'],
  ])('%s', (n, m) => expect(kind(n, m)).toBe('open'));
});
describe('AC-105-6 주관 기관 쪽은 그 사업 이름이 있고 신청하는 길이 적힌 칸만 근거다', () => {
  it('빈 칸 틀과 메뉴 글', () => {
    expect(readPage('신청 방법 안내 신청절차 - 심사 및 발표 - 신청 사이트 - 제출 서류 - 기타 사항 기타 유익 정보')).toBeNull();
    expect(readPage('신청방법 관할관서찾기 민원신청 민원신청 서식민원 질의민원 빠른인터넷상담 국민제안')).toBeNull();
    expect(readPage('신청방법 사용방법 사용처검색 종합민원 종합민원 시민 중심, 으뜸 정읍 민원편의서비스')).toBeNull();
    expect(readPage('신청시기 및 방법 시기 2026. 3월 중 방법 충북창조경제혁신센터 공고를 통한 참여자 모집')).toBeNull();
  });
});

const P = (more: Partial<YouthPolicy>): YouthPolicy => ({ DOCID: '1', PLCY_NM: '청년 이사비 지원', APLY_PRD_SE_CD: '상시', PLCY_APLY_MTHD_CN: '시청 방문 신청', SPRT_TRGT_AGE_LMT_YN: 'N', SPRT_TRGT_MIN_AGE: '19', SPRT_TRGT_MAX_AGE: '39', STDG_NM: '경상남도 진주시', SPRVSN_INST_CD_NM: '경상남도 진주시 인구청년과', ...more });
const ALL = '서울특별시 종로구,부산광역시 중구,대구광역시 중구,인천광역시 중구,경기도 수원시,강원특별자치도 춘천시,충청북도 청주시,충청남도 천안시,경상북도 포항시,경상남도 창원시,제주특별자치도 제주시,울산광역시 중구,대전광역시 동구,세종특별자치시 세종시,전북특별자치도 전주시,전남광주통합특별시 목포시';
describe('AC-105-7 나이와 사는 곳은 온통청년 상세가 보여 주는 대로', () => {
  it('시군 정책은 그 시도이고, 시군까지 맞는지는 모른다고 둔다', () => {
    const f = youthFields(P({}));
    expect(f.eligibilityQuote).toBe('연령 19~39세 · 진주시 거주');
    expect(f.constraints).toMatchObject({ minAge: 19, maxAge: 39, region: '경남', unsure: true, open: false });
    expect(f.name).toBe('[경남] 청년 이사비 지원');
    expect(f.tags).toEqual(['청년']);
  });
  it('광역시의 구도 구까지 맞는지는 모른다', () => {
    const f = youthFields(P({ STDG_NM: '부산광역시 사하구' }));
    expect(f.eligibilityQuote).toBe('연령 19~39세 · 부산 사하구 거주');
    expect(f.constraints).toMatchObject({ region: '부산', unsure: true });
  });
  it('시도 전체 정책은 그 시도', () => {
    const f = youthFields(P({ STDG_NM: '경상남도 창원시 의창구,경상남도 진주시,경상남도 통영시', PLCY_NM: '경남 청년 이사비 지원' }));
    expect(f.constraints.region).toBe('경남'); expect(f.constraints.unsure).toBeUndefined();
    expect(f.name).toBe('경남 청년 이사비 지원');
  });
  it('전남광주통합특별시는 광주의 구와 전남의 시군을 가른다', () => {
    expect(youthFields(P({ STDG_NM: '전남광주통합특별시 남구' })).constraints).toMatchObject({ region: '광주', unsure: true });
    expect(youthFields(P({ STDG_NM: '전남광주통합특별시 여수시' })).constraints).toMatchObject({ region: '전남', unsure: true });
    expect(youthFields(P({ STDG_NM: '전남광주통합특별시 여수시,전남광주통합특별시 동구' })).constraints).toMatchObject({ region: null, regions: ['광주', '전남'] });
  });
  it('전국 정책은 사는 곳을 안 가린다', () => {
    const f = youthFields(P({ STDG_NM: ALL }));
    expect(f.constraints.region).toBeNull(); expect(f.constraints.regions ?? null).toBeNull(); expect(f.eligibilityQuote).toBe('연령 19~39세'); expect(f.name).toBe('청년 이사비 지원');
  });
  it('나이 제한 칸이 Y면 온통청년은 제한없음으로 보여 준다 — 19~39를 옮기지 않는다', () => {
    const f = youthFields(P({ SPRT_TRGT_AGE_LMT_YN: 'Y', STDG_NM: ALL }));
    expect(f.constraints).toMatchObject({ minAge: null, maxAge: null, open: false }); expect(f.eligibilityQuote).toBeNull(); expect(f.tags).not.toContain('누구나');
  });
  it('글에 적힌 나이가 칸과 다르면 글을 따르고, 글 안에서도 다르면 나이를 말하지 않는다', () => {
    expect(youthFields(P({ PLCY_SPRT_CN: '만 18세~34세 청년임차인 중개보수 감면' })).constraints).toMatchObject({ minAge: 18, maxAge: 34 });
    expect(youthFields(P({ PLCY_SPRT_CN: '가족돌봄청년 13~39세, 고립은둔청년 19~34세' })).constraints).toMatchObject({ minAge: null, maxAge: null });
  });
  it('부서 이름만 적힌 주관 기관에는 지역을 붙인다', () => {
    expect(youthFields(P({ SPRVSN_INST_CD_NM: '청년인구정책과', STDG_NM: '충청남도 공주시' })).organizer).toBe('공주시 청년인구정책과');
    expect(youthFields(P({})).organizer).toBe('경상남도 진주시 인구청년과');
  });
  it('쓰는 글이 없는 정책은 신청서만 내는 것으로 표시한다', () => {
    expect(youthFields(P({ PLCY_NM: '청년 면접정장 대여', SBMSN_DCMNT_CN: '신청서, 주민등록등본' })).formOnly).toBe(true);
    expect(youthFields(P({ PLCY_NM: '청년몰 점포 모집', SBMSN_DCMNT_CN: '신청서, 사업계획서' }))).not.toHaveProperty('formOnly');
    expect(youthFields(P({ PLCY_NM: '청년 서포터즈 운영', SBMSN_DCMNT_CN: '' }))).not.toHaveProperty('formOnly');
  });
  it('깨진 기호를 글자로 바꾼다', () => expect(youthFields(P({ PLCY_EXPLN_CN: '&lsquo;고용복지&rsquo; 탭 &amp;middot; 신청 &rarr; 끝', PLCY_SPRT_CN: '', PLCY_APLY_MTHD_CN: '' })).lines).toEqual(['‘고용복지’ 탭 · 신청 → 끝']));
  it('공고 내용의 쉼표 뒤는 한 칸, 금액의 쉼표는 그대로', () => expect(youthFields(P({ PLCY_SPRT_CN: '정장(치마,바지),구두 대여 1,000원,7번 부스', PLCY_EXPLN_CN: '', PLCY_APLY_MTHD_CN: '', SBMSN_DCMNT_CN: '' })).lines).toEqual(['## 지원 내용', '정장(치마, 바지), 구두 대여 1,000원, 7번 부스']));
  it('공고 내용은 온통청년 글을 옮기고, 해당없음 칸은 뺀다', () => {
    const f = youthFields(P({ PLCY_EXPLN_CN: '이사한 청년의 이사비를 돕습니다', PLCY_SPRT_CN: '○ 최대 50만원\n○ 생애 1회', ADD_APLY_QLFC_CND_CN: '해당 없음', SBMSN_DCMNT_CN: '신청서' }));
    expect(f.lines).toEqual(['이사한 청년의 이사비를 돕습니다', '## 지원 내용', '최대 50만원', '생애 1회', '## 신청 방법', '시청 방문 신청', '## 제출 서류', '신청서']);
  });
});

describe('AC-105-8 같은 정책이 두 번 올라오면 하나만', () => {
  it('이름과 지역이 같으면 나중에 고친 것', () => {
    const a = P({ DOCID: 'a', LAST_MDFCN_DT: '2026-04-01 10:00:00.0' }), b = P({ DOCID: 'b', PLCY_NM: '2026년 청년 이사비 지원', LAST_MDFCN_DT: '2026-10-01 10:00:00.0' }), c = P({ DOCID: 'c', STDG_NM: '경상남도 통영시' });
    expect(sameYouth([a, b, c])).toEqual(new Set(['a']));
  });
});

describe('AC-105-1 날짜가 있는 정책도 같은 기준으로 거른다', () => {
  const mk = (id: string, name: string): PublicListing => ({ slug: `y-${id}`, name, category: '지원사업', kind: '지원사업', deadline: '2026-12-31', deadlineTime: null, rolling: false, url: `https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/${id}`, organizer: null, prize: null, eligibilityQuote: null, tags: [], constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false }, clauses: [], aiUse: 'UNSTATED' });
  it('여러 정책이 한 쪽을 가리키면 그 쪽에 이름이 있는 정책만 근거로 읽는다', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const u = 'https://city.example/job?id=1', q = (DOCID: string, PLCY_NM: string) => P({ DOCID, PLCY_NM, PLCY_APLY_MTHD_CN: '', REF_URL_ADDR1: u });
    const rows = [q('21', '면접의상 무료대여 서비스'), q('22', '청년도전 지원사업')];
    const got = await dropNoApply([mk('21', '면접의상 무료대여 서비스'), mk('22', '청년도전 지원사업')], [], [], DAY, { policies: async () => rows, page: async () => '청년도전 지원사업 안내 신청방법 고용24 홈페이지 접속 후 신청 맞춤형 프로그램 제공' });
    expect(got.map((l) => l.slug)).toEqual(['y-22']);
  });
  it('근거를 못 찾은 정책은 고친 날이 그대로면 14일 동안 다시 묻지 않는다', () => {
    const s = { mod: 'm', at: '2026-12-20', kind: 'unknown' as const, quote: '' };
    expect([stillKnown(s, 'm', DAY), stillKnown(s, 'm2', DAY), stillKnown(s, 'm', '2027-01-03'), stillKnown(undefined, 'm', DAY)]).toEqual([true, false, false, false]);
  });
  it('신청할 것이 없는 날짜 있는 정책은 빠지고, 실리는 것은 자격 칸이 채워진다', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const rows = [P({ DOCID: '11', APLY_PRD_SE_CD: '진행중', APLY_PRD_END_YMD: '20261231', REF_URL_ADDR1: 'https://city.example/move?id=2' }), P({ DOCID: '12', PLCY_NM: '청년정책위원회 운영', APLY_PRD_SE_CD: '진행중', APLY_PRD_END_YMD: '20261231', PLCY_APLY_MTHD_CN: '' })];
    const got = await dropNoApply([mk('11', '청년 이사비 지원'), mk('12', '청년정책위원회 운영')], [], [], DAY, { policies: async () => rows, page: async () => `청년 이사비 지원 안내 ${'글 '.repeat(150)}` });
    expect(got.map((l) => l.name)).toEqual(['[경남] 청년 이사비 지원']);
    expect(got[0]).toMatchObject({ slug: 'y-11', organizer: '경상남도 진주시 인구청년과', constraints: { region: '경남', minAge: 19 } });
  });
});

describe('12/28 실을 372개를 읽고 고친 것', () => {
  const seosan = (DOCID: string, PLCY_NM: string, org = '건강증진과') => P({ DOCID, PLCY_NM, STDG_NM: '충청남도 태안군', SPRVSN_INST_CD_NM: org });
  it('지역 칸이 이름과 다르면 이름을 따르고, 이름에 지역이 없으면 같은 부서의 다른 정책을 따른다', () => {
    const list = placed([P({ DOCID: '0', STDG_NM: '충청남도 서산시', PLCY_NM: '임신축하금' }), seosan('1', '서산시 임신축하금 지원'), seosan('2', '출산가정 산후조리비용 지원'), seosan('3', '태안 청년 이사비 지원', '신속허가과')]);
    expect(list.map((p) => p.STDG_NM)).toEqual(['충청남도 서산시', '충청남도 서산시', '충청남도 서산시', '충청남도 태안군']);
  });
  it('「제주 청년」은 제주시가 아니라 제주도다', () => {
    const both = '제주특별자치도 제주시,제주특별자치도 서귀포시';
    expect(placed([P({ PLCY_NM: '제주 청년 희망충전 월세 지원', STDG_NM: both })])[0]!.STDG_NM).toBe(both);
  });
  it('도 부서가 시군 하나만 고른 것은 도 전체다', () => {
    const f = youthFields(P({ PLCY_NM: '청년신혼부부 월세지원 사업', STDG_NM: '경상북도 울진군', SPRVSN_INST_CD_NM: '경상북도 건설도시국 건축디자인과' }));
    expect(f.eligibilityQuote).toContain('경북 거주'); expect(f.constraints.unsure).toBeUndefined();
    expect(youthFields(P({ STDG_NM: '경상북도 영덕군', SPRVSN_INST_CD_NM: '경상북도 영덕군' })).eligibilityQuote).toContain('영덕군');
  });
  it('전국 정책은 시군 목록이 조금 달라도 같은 정책이다', () => {
    expect(sameYouth([P({ DOCID: 'a', STDG_NM: ALL, LAST_MDFCN_DT: '1' }), P({ DOCID: 'b', STDG_NM: `${ALL},경기도 화성시`, LAST_MDFCN_DT: '2' })])).toEqual(new Set(['a']));
  });
  it('같은 신청 글로 더 넓은 지역에 다시 올린 것은 넓은 것 하나만', () => {
    const PLCY_APLY_MTHD_CN = '○ 신청방법 · 진흥원 홈페이지(www.gie.kr) 접속 · 성인진로상담 메뉴 클릭 · 정보입력 후 접수', at = '전남광주통합특별시 동구';
    expect(sameYouth([P({ DOCID: 'a', STDG_NM: at, PLCY_APLY_MTHD_CN }), P({ DOCID: 'b', STDG_NM: `${at},전남광주통합특별시 목포시`, PLCY_APLY_MTHD_CN })])).toEqual(new Set(['a']));
  });
  it('나중에 다시 올린 줄이 마감이면 옛 상시 줄도 끝난 것이다', () => {
    const a = P({ DOCID: '1', PLCY_NM: '청년온가 정기 입주자 모집', PLCY_APLY_MTHD_CN: 'o 신청방법 : 이메일 접수(youth@example.com)' });
    expect(shutTwin(a, [a, { ...a, DOCID: '2', APLY_PRD_SE_CD: '마감' }])).toContain('마감');
    expect(shutTwin(a, [a, { ...a, DOCID: '0', APLY_PRD_SE_CD: '마감' }])).toBeNull();
  });
  it('기관 쪽 신청방법 칸의 기간이 지났으면 끝난 것이다', () => expect(readPage('신청방법 신청시기 : 2024. 2. 26. ~ 2025. 2. 25.(1년간) 신청방법 : 복지로 온라인 신청', DAY)?.kind).toBe('ended'));
  it('여럿이 쓰는 쪽은 그 사업 이름 뒤의 글만 읽는다', () => expect(nearName('자산관리 신청방법 센터 방문 신청 청년 카페 운영 시간 09시', '청년카페 운영')).toBe('청년 카페 운영 시간 09시'));
  it.each([['청년쉐어하우스', '입주자 모집 (결원시) 홈페이지, SNS 홍보'], ['연합생활관', '홈페이지 신청 - 1학기 정기모집: 1월 19일~1월 30일'], ['도시리브투게더', '첫사업 홈페이지 방문(분양문의 041-977-2600)']])('%s은 지금 받는 것이 아니다', (n, m) => expect(kind(n, m)).not.toBe('open'));
  it('다른 곳에서 이미 실은 같은 정책은 이름과 사는 곳이 같을 때만 같은 것이다', () => {
    const l = (name: string, region: string | null = null) => ({ name, constraints: { region } }) as unknown as PublicListing;
    expect(already(P({ PLCY_NM: '청년 국가기술자격 응시료 지원 사업', STDG_NM: ALL }), l('청년 국가기술자격 응시료 50% 지원'))).toBe(true);
    expect(already(P({ PLCY_NM: '(복지부) 26년 정신건강 심리상담 바우처사업', STDG_NM: ALL }), l('정신건강 심리상담 바우처'))).toBe(true);
    expect(already(P({ PLCY_NM: '정신건강 심리상담 바우처 사업', STDG_NM: '충청남도 천안시,충청남도 공주시' }), l('정신건강 심리상담 바우처'))).toBe(false);
  });
  it('괄호 설명이 다르면 다른 사업이다', () => {
    const at = '전남광주통합특별시 동구', a = P({ DOCID: 'a', PLCY_NM: '고용이음 안착 지원금(비자발적 퇴사) 지원', STDG_NM: at });
    expect(sameYouth([a, { ...a, DOCID: 'b', PLCY_NM: '고용이음 안착 지원금(이·전직) 지원' }])).toEqual(new Set());
  });
  it('나이가 한쪽만 적힌 칸은 이하로 적고, 아이 나이는 옮기지 않는다', () => {
    const f = (a: string, b: string) => youthFields(P({ SPRT_TRGT_MIN_AGE: a, SPRT_TRGT_MAX_AGE: b, STDG_NM: ALL }));
    expect(f('0', '34').eligibilityQuote).toBe('연령 34세 이하'); expect(f('0', '34').constraints).toMatchObject({ minAge: null, maxAge: 34 });
    expect(f('0', '1').eligibilityQuote).toBeNull(); expect(f('0', '99999').eligibilityQuote).toBeNull(); expect(f('16', '18').eligibilityQuote).toBe('연령 16~18세');
  });
  it('실린 상시 정책도 사업 기간이 지나면 닫는다', () => {
    const r = { APLY_PRD_SE_CD: '상시', BIZ_PRD_BGNG_YMD: '20260101', BIZ_PRD_END_YMD: '20261231' };
    expect(youthTermPast(r, '2026-12-31')).toBeNull(); expect(youthTermPast(r, '2027-01-01')).toContain('20261231');
    expect(youthTermPast({ ...r, BIZ_PRD_END_YMD: '' }, '2027-01-01')).toBeNull(); expect(youthTermPast({ ...r, BIZ_PRD_END_YMD: '29991231' }, '2027-01-01')).toBeNull();
  });
  it('이미 실린 정책이 다른 꼴의 주소로 오면 옛 쪽 하나로 둔다', async () => {
    const o = { slug: 'old', url: 'https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/31?isNew=N' } as PublicListing;
    const got = await dropNoApply([{ ...o, slug: 'new', url: o.url.replace('?isNew=N', '') }], [o], [], DAY);
    expect(got.map((l) => [l.slug, l.url])).toEqual([[o.slug, o.url]]);
  });
});

describe('§105 AC-105-10~13 기관 쪽에서 끝난 것, 아직 안 열린 것', () => {
  const T = '2026-12-28';
  it('이름 바로 뒤의 신청기간이 모두 지났으면 끝난 것', () => {
    expect(shutOn('경기청년 기후특사단 접수기간 2026-06-11 09:00~2026-06-25 18:00 경기도 의 또 다른 사업! 근로자 지원 접수기간 2026-12-24~2027-01-15', '경기청년 기후특사단', T, false)).toContain('2026-06-11');
    expect(shutOn('청년 면접정장 대여사업 신청기간 : 2026. 1. 27.(화) ~ 2026-11-25 12:00', '진주시 청년 면접정장 대여사업', T, true)).not.toBeNull();
    expect(shutOn('주거비 신청기간: ’26. 3. 3.(화) ~ 3. 23.(월) 지원기간: 최대 6년', '모두가 주거비', T, false)).not.toBeNull();
  });
  it('마감이라는 말은 그 사업 것일 때만 읽는다', () => {
    expect(shutOn('청년공유주택 모집마감', '청년공유주택', T, false)).not.toBeNull();
    expect(shutOn('청년공유주택 입주 안내 문의. 다른 특강 모집마감', '청년 창업자금', T, true)).toBeNull();
    expect(shutOn('일자리종합지원센터 특강 [모집마감]', '천안시 일자리종합지원센터', T, true)).toBeNull();
    expect(shutOn('청년공유주택 모집마감 임박 신청하기', '청년공유주택', T, false)).toBeNull();
  });
  it('아직 받는 칸이 하나라도 있거나 날을 모르면 두고 본다(1차 104, 263)', () => {
    expect(applyEnds('신청기간 : 2024.12. ~ 2025.12. (사업별 상이) 신청기간 : 2025.1.1.~2025.11.30.')).toEqual([null, '2025-11-30']);
    expect(shutOn('대출이자 지원 신청기간 : 2024.12. ~ 2025.12. 신청기간 : 2025.1.1.~2025.11.30.', '대출이자 지원', T, false)).toBeNull();
    expect(shutOn('이자 지원 신청기간 2026. 1. 1. ~ 2026. 12. 31.', '이자 지원', T, false)).toBeNull();
    expect(shutOn('이자 지원 신청기간 2026. 1. 1. ~ 예산 소진 시까지', '이자 지원', T, false)).toBeNull();
  });
  it('닫힌 신청 폼', () => { expect(shutOn('참여할 수 없는 설문입니다', '캠퍼스 참여자', T, false)).toBe('참여할 수 없는 설문'); });
  it('시작일이 안 왔으면 그날까지 안 싣는다', () => {
    expect(notYet({ APLY_PRD_BGNG_YMD: '20270201' }, T)).toBe('신청 시작 2027-02-01');
    expect(notYet({ APLY_PRD_BGNG_YMD: '20270201' }, '2027-02-01')).toBeNull();
    expect(notYet({ APLY_PRD_BGNG_YMD: '0' }, T)).toBeNull();
  });
  it('사람이 뺀 것: 다시 볼 날 전에는 그대로, 뒤에는 끝난 것만 글이 바뀔 때까지', () => {
    const s = { id: '1', mod: 'a', kind: 'ended' as const, quote: '', source: '', checkedAt: T, again: '2027-01-18' };
    expect([stillShut(s, 'b', T), stillShut(s, 'a', '2027-01-18'), stillShut(s, 'b', '2027-01-18'), stillShut({ ...s, kind: 'unknown' }, 'a', '2027-01-18'), stillShut(undefined, 'a', T)]).toEqual([true, true, false, false, false]);
  });
  it('뺀 표와 확인한 표에 같은 정책이 없고, 뺀 것은 목록에 없다', () => {
    const shut = readShut(readFileSync('data/youth-shut.jsonl', 'utf8')), sure = readConfirmed(readFileSync('data/youth-apply.jsonl', 'utf8'), T);
    expect([...shut.keys()].filter((k) => sure.has(k))).toEqual([]);
    expect([...shut.values()].filter((s) => !s.quote || !s.source || s.again <= s.checkedAt)).toEqual([]);
  });
  it('안쪽 쪽을 하나도 못 읽은 새 정책은 안 싣고, 읽었는데 안 끝났으면 싣는다', async () => {
    const base = { APLY_PRD_SE_CD: '상시', PLCY_APLY_MTHD_CN: '정부24 온라인 신청', PLCY_EXPLN_CN: '이사비 지원', STDG_NM: '경상남도 진주시', SPRVSN_INST_CD_NM: '경상남도 진주시', LAST_MDFCN_DT: '2026-12-01' };
    const pol = [{ ...base, DOCID: '91', PLCY_NM: '가나다 이사비', APLY_URL_ADDR: 'https://a.kr/' }, { ...base, DOCID: '92', PLCY_NM: '라마바 월세', APLY_URL_ADDR: 'https://b.kr/x?id=2' }, { ...base, DOCID: '93', PLCY_NM: '사아자 응시료', APLY_URL_ADDR: 'https://c.kr/x?id=3' }];
    const fresh = pol.map((p) => ({ url: `https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/${p.DOCID}`, name: p.PLCY_NM, rolling: true, deadline: null, slug: p.DOCID })) as unknown as PublicListing[];
    const page = async (u: string) => (u.includes('c.kr') ? `사아자 응시료 신청기간 2026.1.1 ~ 2026.3.1 ${'글'.repeat(300)}` : `라마바 월세 안내 ${'글'.repeat(300)}`);
    const got = await dropNoApply(fresh, [], [], T, { policies: async () => pol, page });
    expect(got.map((l) => l.slug)).toEqual(['92']);
  });
});

describe('§105 AC-105-14 나이와 사는 곳', () => {
  const q = (p: YouthPolicy) => youthFields({ PLCY_NM: '보증료 지원', SPRT_TRGT_AGE_LMT_YN: 'Y', ...p }).eligibilityQuote;
  it('청년 외도 받는 정책은 나이를 말하지 않는다', () => {
    expect(q({ STDG_NM: '울산광역시 중구,울산광역시 남구', PLCY_SPRT_CN: '무주택 청년(19세~39세)·청년 외(추가)·신혼부부' })).toBe('울산 거주');
    expect(q({ STDG_NM: '울산광역시 중구,울산광역시 남구', PLCY_SPRT_CN: '청년* 외 임차인 90% * 만19세~만39세' })).toBe('울산 거주');
    expect(q({ STDG_NM: '울산광역시 중구,울산광역시 남구', PLCY_SPRT_CN: '부부 중 1명이 만 19~39세' })).toBe('울산 거주');
  });
  it('30세 미만은 29세까지', () => { expect(q({ PLCY_SPRT_CN: '만19세 ~ 30세 미만 미혼청년' })).toBe('연령 19~29세'); });
  it('한 시의 구를 모두 고르면 그 시, 거주지 무관이면 조건 없음', () => {
    expect(q({ STDG_NM: '전북특별자치도 전주시 완산구,전북특별자치도 전주시 덕진구' })).toBe('전주시 거주');
    expect(q({ STDG_NM: '전남광주통합특별시 곡성군', PLCY_SPRT_CN: '모집 대상 ※거주지 무관' })).toBeNull();
  });
});

describe('AC-105-15 그곳에 안 살아도 되는 길이 원문에 있으면 사는 곳으로 안 맞음을 내지 않는다', () => {
  const f = (more: Partial<YouthPolicy>) => youthFields({ PLCY_NM: '면접정장 대여', SPRT_TRGT_AGE_LMT_YN: 'Y', STDG_NM: '전북특별자치도 전주시', SPRVSN_INST_CD_NM: '전북특별자치도 전주시', ...more } as YouthPolicy);
  it.each([
    ['부모가 산다', { ETC_MTTR_CN: '예비부부 중 한 명 이상의 부 또는 모가 전주시에 주민등록을 두고 거주하고 있는 사람' }],
    ['그곳 학교에 다닌다', { PLCY_SPRT_CN: '본인이 남구 주민이거나 남구 소재 대학교에 재(휴)학 중인 청년' }],
    ['그곳 기업 면접을 본다', { ADD_APLY_QLFC_CND_CN: '타 지역 거주(거소) 청년의 경우 부산소재 기업 면접 시 가능' }],
    ['옮겨 온다', { PLCY_SPRT_CN: '(대상) 울진군으로 전입오는 무주택 청년' }],
    ['살 예정이다', { PLCY_SPRT_CN: '(대상) 군포시 거주(예정) 1인가구 청년' }],
  ])('%s', (_, more) => { const x = f(more); expect(x.constraints).toMatchObject({ region: null, unsure: true }); expect(x.eligibilityQuote).toContain('전주시 거주(아니어도 되는 경우 있음)'); expect(x.name).toBe('[전북] 면접정장 대여'); });
  it('사는 사람만 받으면 그대로', () => { const x = f({ PLCY_SPRT_CN: '전주시에 주민등록을 두고 거주하는 청년. 부모 명의 주택 거주자 제외' }); expect(x.constraints.region).toBe('전북'); expect(x.eligibilityQuote).toBe('전주시 거주'); });
});

describe('AC-105-16 겹쳐서 뺀 정책은 짝이 실린 뒤 회차에서도 되살아나지 않는다', () => {
  const pol = [
    { DOCID: '71', PLCY_NM: '2026 청년 자산관리 주치의제 운영', LAST_MDFCN_DT: '2026-10-20' },
    { DOCID: '72', PLCY_NM: '청년 자산관리 주치의제(1:1 재무상담)', LAST_MDFCN_DT: '2026-04-09' },
    { DOCID: '73', PLCY_NM: '청년 이사비 지원', LAST_MDFCN_DT: '2026-04-09' },
  ].map((p) => ({ APLY_PRD_SE_CD: '상시', STDG_NM: '전남광주통합특별시 북구', PLCY_APLY_MTHD_CN: '북구청년센터 홈페이지 온라인 신청', REF_URL_ADDR1: `https://city.example/a?id=${p.DOCID}`, ...p })) as unknown as YouthPolicy[];
  const row = (p: YouthPolicy) => ({ url: `https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/${p.DOCID}`, name: p.PLCY_NM, rolling: true, deadline: null, slug: p.DOCID }) as unknown as PublicListing;
  const run = (fresh: YouthPolicy[], prev: YouthPolicy[]) => { vi.spyOn(console, 'log').mockImplementation(() => {}); return dropNoApply(fresh.map(row), prev.map(row), [], DAY, { policies: async () => pol, page: async () => '안내 '.repeat(200) }); };
  it('첫 회차에서는 하나만', async () => expect((await run(pol, [])).map((l) => l.slug)).toEqual(['71', '73']));
  it('짝이 실린 다음 회차에서도 안 실린다', async () => expect((await run([pol[1]!, pol[2]!], [pol[0]!])).map((l) => l.slug)).toEqual(['73']));
});

describe('AC-105-17 다른 사이트에서 먼저 실린 시군 정책과 꼬리말만 다른 정책은 한 번만 싣는다', () => {
  const at = (region: string | null) => ({ minAge: null, maxAge: null, studentOnly: false, region, business: null, open: false }) as PublicListing['constraints'];
  const pol = (PLCY_NM: string, STDG_NM: string) => ({ PLCY_NM, STDG_NM }) as YouthPolicy;
  const GJ = ['동구', '서구', '남구', '북구', '광산구'].map((g) => `전남광주통합특별시 ${g}`).join(',');
  it.each([
    ['2026년 지역인재채용 인센티브지원사업', '경상북도 청송군', '[경북] 청송군 2026년 지역인재채용 인센티브 지원사업 참여기업 모집 공고', '경북'],
    ['2026년도 청년창업특례보증 지원', GJ, '[광주] 2026년 청년창업특례보증 지원계획 공고', '광주'],
    ['청년도전지원사업', '충청남도 당진시', '[고용노동부] 2026년 당진시 청년도전지원사업 분야 : 기타', null],
  ])('같은 정책: %s', (n, place, name, region) => expect(already(pol(n, place), { name, constraints: at(region) })).toBe(true));
  it.each([
    ['다른 시군이 따로 받는 같은 이름', '청년도전지원사업', '충청남도 서산시', '[고용노동부] 2026년 당진시 청년도전지원사업 분야 : 기타', null],
    ['시군 이름이 없는 공고', '청년도전지원사업', '충청남도 당진시', '2026년 청년도전지원사업 참여자 모집', '충남'],
    ['다른 시도의 같은 구 이름', '청년도전지원사업', '대구광역시 남구', '2027 남구 청년도전지원사업 참여자 모집', null],
    ['도 정책과 시 공고', '청년창업 특례보증', '경기도 수원시 장안구,경기도 평택시', '[경기] 평택시 청년창업 특례보증 지원 공고', '경기'],
    ['다른 해', '2026년 청년도전지원사업', '충청남도 당진시', '2027년 당진시 청년도전지원사업', '충남'],
    ['수행기관마다 모집하는 전국 사업', '청년일자리도약장려금', '', '[종로여성인력개발센터] 2026년 청년일자리도약장려금 참여기업 모집 공고', null],
  ])('다른 공고: %s', (_, n, place, name, region) => expect(already(pol(n, place), { name, constraints: at(region) })).toBe(false));
});
