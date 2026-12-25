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
