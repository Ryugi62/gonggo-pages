// 12/25 정한 모양 — 상세 정보 줄의 자격 값(projects/공고콕-앱인토스-2026/정한모양-자격줄-2026-12-25.md 상태표 11꼴)
import { describe, it, expect } from 'vitest';
import { infoRows, eligTrim, eligLineOk, eligTagNames, dropShownLine } from '../src/application/detailFit.ts';

const row = (tags: string[], eligSource: string | null, keepTags = false) => infoRows({ deadlineText: null, ddayLabel: null, tags, eligSource, keepTags })[1]!;

describe('자격 줄 값 (상태표 11꼴)', () => {
  it('1 부산 10차: 짧은 원문 줄이 꼬리표 대신, 바로가기 없음 표시', () => {
    const r = row(eligTagNames(['창업자'], ['사업자']), '부산시 소재 소기업ㆍ소상공인');
    expect(r.value).toBe('부산시 소재 소기업ㆍ소상공인'); expect(r.quote).toBe(true);
  });
  it('2 대전: 법 이름을 떼고 26자', () => {
    const r = row(['사업자'], '대전광역시에 본사 또는 사업장을 소재한「중소기업기본법」의 중소기업');
    expect(r.value).toBe('대전광역시에 본사 또는 사업장을 소재한 중소기업'); expect(r.quote).toBe(true);
  });
  it('3 사업자, 긴 줄 → 사업자', () => {
    expect(row(eligTagNames(['창업자'], ['사업자']), '산업위기지역 내 소재하며 주된 업종이 위기업종에 해당하고 사업재편 및 산업전환을 추진하고자 하는 기업').value).toBe('사업자');
  });
  it('4 예비창업 섞임, 긴 줄 → (예비)창업자', () => {
    expect(row(eligTagNames(['창업자'], ['예비창업', '사업자']), '예비창업자 또는 사업을 개시한 날이 7년 이내인 창업기업 나. 입주 후 6개월 이내 법인 설립이 가능한 자').value).toBe('(예비)창업자');
  });
  it('5 문학고을: 대학생, 대학원생, 일반인', () => {
    expect(row(['대학생 등'], '대학생, 대학원생, 일반인').value).toBe('대학생, 대학원생, 일반인');
  });
  it('6 한옥 디자인: 긴 줄 → 꼬리표', () => {
    expect(row(['대학생'], '계획부문 학생부 2년제 대학 이상 건축, 실내건축 및 디자인 관련학과 대학원생(휴학생 포함) 계획부문 일반부 일반인').value).toBe('대학생');
  });
  it('7 제한 없음 → 누구나', () => { const r = row(['누구나'], '제한 없음'); expect(r.value).toBe('누구나'); expect(r.quote).toBeUndefined(); });
  it('8 대한민국 국내 거주 누구나 → 그 줄', () => { expect(row(['누구나'], '대한민국 국내 거주 누구나').value).toBe('대한민국 국내 거주 누구나'); });
  it('9 영어 → 꼬리표', () => { expect(row(['대학생'], 'Who can participate: any UG or PG student').value).toBe('대학생'); });
  it('10 안내문 → 사업자', () => { expect(row(eligTagNames(['창업자'], ['사업자']), '다음 어느 하나에 해당하는 기업').value).toBe('사업자'); });
  it('11 비었음 → 원문에서 확인해 주세요', () => { expect(row([], null).value).toBe('원문에서 확인해 주세요'); });
  it('해외 공고는 꼬리표 그대로', () => { expect(row(['인도에 있는 학교 학생만'], '대학생', true).value).toBe('인도에 있는 학교 학생만'); });
});

describe('다듬기와 고르기', () => {
  it('글머리·칸 이름·뒤꼬리', () => {
    expect(eligTrim('■ 신청대상 : 도내 중소기업 ※ 휴폐업 제외')).toBe('도내 중소기업');
    expect(eligTrim('가. 지원대상 부산 소재 소상공인 제외대상 유흥업')).toBe('부산 소재 소상공인');
    expect(eligTrim('연령 19~39세 · 학력 제한없음 · 취업 미취업자')).toBe('19~39세 · 미취업자');
  });
  it('문장 가운데는 자르지 않는다(뜻이 넓어지는 것 막기)', () => {
    const s = eligTrim('국내 중소ㆍ중견기업 중 스마트공장 구축이 필요한 제조기업');
    expect(s).toBe('국내 중소ㆍ중견기업 중 스마트공장 구축이 필요한 제조기업');
  });
  it('32자 넘으면 원문 줄 아님', () => { expect(eligLineOk('가'.repeat(31) + '기업')).toBe(false); expect(eligLineOk('가'.repeat(30) + '기업')).toBe(true); });
  it('창업자 이름은 자격 줄에서만 바꾼다(다른 꼬리표 그대로)', () => {
    expect(eligTagNames(['청년', '창업자'], ['사업자'])).toEqual(['청년', '사업자']);
    expect(eligTagNames(['대학생', '누구나'], null)).toEqual(['대학생', '누구나']);
  });
  it('아래 칸의 같은 첫 줄은 뺀다', () => {
    expect(dropShownLine(['부산시 소재 소기업ㆍ소상공인'], '부산시 소재 소기업ㆍ소상공인')).toEqual([]);
    expect(dropShownLine(['지원대상 : 부산시 소재 소기업ㆍ소상공인', '※ 휴업 제외'], '부산시 소재 소기업ㆍ소상공인')).toEqual(['※ 휴업 제외']);
    expect(dropShownLine(['대전광역시에 본사를 둔 중소기업'], null)).toEqual(['대전광역시에 본사를 둔 중소기업']);
  });
});

describe('아래 칸과 겹침 — 법 이름을 뗐으면 같은 줄 아님', () => {
  it('대전 원문 줄은 아래에 남는다', () => {
    const raw = '대전광역시에 본사 또는 사업장을 소재한「중소기업기본법」의 중소기업';
    expect(dropShownLine([raw], eligTrim(raw))).toEqual([raw]);
    expect(eligTrim('공모대상 : 도내 거주 청소년')).toBe('도내 거주 청소년');
  });
});

describe('확인 못 한 공고', () => {
  it('제한 없음이어도 누구나라 하지 않는다', () => {
    expect(infoRows({ deadlineText: null, ddayLabel: null, tags: [], eligSource: '제한 없음', unsure: true })[1]!.value).toBe('원문에서 확인해 주세요');
    expect(infoRows({ deadlineText: null, ddayLabel: null, tags: [], eligSource: '참가자격 누구나 접수기간', unsure: true })[1]!.value).toBe('원문에서 확인해 주세요');
    expect(infoRows({ deadlineText: null, ddayLabel: null, tags: [], eligSource: '대학생, 대학원생, 일반인', unsure: true })[1]!.value).toBe('대학생, 대학원생, 일반인');
  });
});

describe('다듬기 더', () => {
  it('참여대상 칸 이름, 낫표 없는 법 이름', () => {
    expect(eligTrim('참여대상: 19세~39세 세종시 거주 청년')).toBe('19세~39세 세종시 거주 청년');
    expect(eligTrim('중소기업기본법 제2조에 따른 대한민국 중소기업')).toBe('대한민국 중소기업');
  });
});

describe('두 줄 값일 때 이름 자리 (정한 모양 4번)', () => {
  it('이름은 값 첫 줄 높이 — 가운데·마지막 줄 맞춤이 아니다', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(new URL('../src/components/DetailFit.astro', import.meta.url), 'utf8');
    expect(css).toMatch(/\.irow \{[^}]*align-items: flex-start/);
    expect(css).toMatch(/\.il \{[^}]*padding-top: 8px[^}]*line-height: 28px/);
  });
});

describe('12/25 검수 막힘 1 — 글머리·칸 이름(8쪽)', () => {
  it.each([
    ['● 참가 자격 및 모집대상 - 누구나', '누구나'],
    ['참가자격 및 모집대상 - 만 19세~만 39세 청년 누구나', '만 19세~만 39세 청년 누구나'],
    ['■ 참가 대상 및 규모 - 전국 대학교 재학생', '전국 대학교 재학생'],
    ['[참가대상] 초등학생·중학생 개인 또는 3인 이하 팀', '초등학생·중학생 개인 또는 3인 이하 팀'],
    ['❍ 모집대상 : 혁신적인 기술 또는 서비스를 보유한 기업', '혁신적인 기술 또는 서비스를 보유한 기업'],
    ['■ 모집 대상 | 만 19~29세 서울/경기 청년 누구나', '만 19~29세 서울/경기 청년 누구나'],
    ['⁃ 예비창업자 또는 창업일로부터 7년 이내 기업', '예비창업자 또는 창업일로부터 7년 이내 기업'],
    ['☞ 부산광역시 소재 수리조선 기업', '부산광역시 소재 수리조선 기업'],
    ['【지원대상】 도내 중소기업', '도내 중소기업'],
  ])('%s', (raw, want) => { expect(eligTrim(raw)).toBe(want); });
});

describe('12/25 검수 막힘 2 — (예비)창업자는 원문으로', () => {
  it.each([
    '다음 요건을 모두 충족하는 창업기업 또는 예비창업자',
    '위치정보 산업에 진출하려는 (예비)창업자 또는 스타트업',
    '팁스 운영사로부터 투자 및 추천을 받은 (예비)창업기업',
    '1인 창업기업 또는 창업 예정인 자',
    '경기도내 창업 7년 이내 창업기업 및 경기도내 창업예정자',
  ])('%s', (t) => { expect(eligTagNames(['창업자'], ['사업자'], t)).toEqual(['(예비)창업자']); });
  it('원문에 없으면 사업자', () => { expect(eligTagNames(['창업자'], ['사업자'], '부산시 소재 중소기업')).toEqual(['사업자']); });
});

describe('12/25 정한 모양 3번 법 이름 · 3-1 별표 (상태표 14줄)', () => {
  it.each([
    ['「중소기업기본법」제2조에 해당하는 중소기업', '중소기업'],
    ['「소상공인기본법」제2조 제1항에서 정한 사업자', '소상공인'],
    ['「중소기업기본법」 제2조 규정에 의한 수원시 소재 중소기업', '수원시 소재 중소기업'],
    ['「중소기업기본법」제2조 및 시행령 제3조에 따른 중소기업', '중소기업'],
    ['「소상공인 보호 및 지원에 관한 법률」제2조에 해당하는 자', '소상공인'],
    ['「관광진흥법」제3조 및 제4조제1항에 따른 여행업체', '여행업체'],
    ['성남시에 소재한「중소기업기본법」제2조 규정에 의한 중소기업', '성남시에 소재한 중소기업'],
    ['중소기업기본법 제2조 및 시행령 제3조에 따른 중소기업', '중소기업'],
    ['중소기업기본법 제2조에 규정한 중소기업', '중소기업'],
    ['관광진흥법 제3조 및 제4조의 규정에 의거 등록한 여행업체', '등록한 여행업체'],
    ['관광사업자 등록 여행업체(관광진흥법 제4조)', '관광사업자 등록 여행업체'],
    ['「소상공인 보호 및 지원에 관한 법률」제2조 및 「소상공인기본법」제2조 제1항에서 정한 사업자', '소상공인'],
    ['관광진흥법 제4조 및 같은 법 시행령 제2조의 규정에 따른 종합여행업, 국내외여행업, 국내여행업 등록업체', '종합여행업, 국내외여행업, 국내여행업 등록업체'],
    ['「소상공인기본법」제2조 및 같은 법 시행령 제3조의 소상공인', '소상공인'],
    ['[ 지원자격 ] - 한국 국적 대학생 개인 또는 팀 ( 최대 3 인 )', '한국 국적 대학생 개인 또는 팀 (최대 3 인)'],
    ['19세~39세* 대한민국 청년', '19세~39세 대한민국 청년'],
    ['대한민국 국민 누구나 ＊ 개인 또는 3인 이하 팀', '대한민국 국민 누구나 · 개인 또는 3인 이하 팀'],
    ['대전광역시에 본사 또는 사업장을 소재한「중소기업기본법」의 중소기업', '대전광역시에 본사 또는 사업장을 소재한 중소기업'],
  ])('%s', (raw, want) => { expect(eligTrim(raw)).toBe(want); expect(eligLineOk(want)).toBe(true); });
  it('넷 밖의 법 + 남은 말 자뿐 → 원문 줄 안 씀(꼬리표)', () => {
    expect(eligLineOk(eligTrim('「식품위생법」제37조에 따른 자'))).toBe(false);
    expect(row(['창업자'].map(() => '사업자'), '「식품위생법」제37조에 따른 자').value).toBe('사업자');
  });
  it('같은 줄 비교(law=false)는 법 이름을 그대로 둔다', () => {
    expect(eligTrim('「중소기업기본법」제2조에 해당하는 중소기업', false)).toBe('「중소기업기본법」제2조에 해당하는 중소기업');
  });
});
