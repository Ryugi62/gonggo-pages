import { describe, it, expect } from 'vitest';
import { badgeState } from '../src/domain/freshness.ts';
import { DAY_SCRIPT } from '../src/infrastructure/dayScript.ts';
import { clauseFoldTitle } from '../src/domain/clause.ts';
import { displayTitle } from '../src/domain/displayText.ts';
import { refineCategory, titleDeadline, refineListing, isGeneralAudience } from '../src/domain/listingQuality.ts';
import { renderPortfolio } from '../src/portfolio/render.ts';

// SPEC §47 — 검수 6회차(84·82·80) 반영
describe('AC-219 배지 3단', () => {
  it('D-day urgent, D-1~3 warn, 그 뒤 normal, 지남 closed — §55 4회차 core 규칙(앱 AC-549)', () => {
    expect(badgeState('2026-12-01', '2026-12-01', false)).toMatchObject({ tone: 'urgent', soon: true });
    expect(badgeState('2026-12-02', '2026-12-01', false)).toMatchObject({ tone: 'warn', soon: false });
    expect(badgeState('2026-12-04', '2026-12-01', false)).toMatchObject({ tone: 'warn', soon: false });
    expect(badgeState('2026-12-05', '2026-12-01', false)).toMatchObject({ tone: 'normal' });
    expect(badgeState('2026-12-09', '2026-12-01', false)).toMatchObject({ tone: 'normal' });
    expect(badgeState('2026-11-30', '2026-12-01', false)).toMatchObject({ tone: 'closed' });
  });
  it('DAY_SCRIPT도 같은 경계로 soon·warn 클래스', () => {
    const mk = (d: string) => { const c = new Set<string>(); const a: Record<string, string> = { 'data-deadline': d };
      return { c, textContent: '', getAttribute: (k: string) => a[k] ?? null, setAttribute: () => {}, removeAttribute: () => {}, hasAttribute: (k: string) => k in a,
        classList: { contains: (k: string) => c.has(k), toggle: (k: string, on: boolean) => { on ? c.add(k) : c.delete(k); } } }; };
    const els = ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-09'].map(mk); // §55 4회차: D-day u · D-1 w · D-3 w · D-4 n · D-8 n
    const doc = { querySelectorAll: (s: string) => (s === '[data-deadline]' ? els : []) };
    new Function('document', 'Intl', 'Date', DAY_SCRIPT.replace(/new Date\(\)/g, `new Date('2026-12-01T03:00:00Z')`))(doc, Intl, Date);
    expect(els.map((e) => (e.c.has('soon') ? 'u' : e.c.has('warn') ? 'w' : 'n'))).toEqual(['u', 'w', 'w', 'n', 'n']);
  });
});

describe('AC-218 조항 접힘 제목', () => {
  it('펼친 내용과 같은 이름, 「판독」 없음', () => {
    const t = clauseFoldTitle([{ kind: 'ONSITE', quote: 'x' }, { kind: 'ELIGIBILITY', quote: 'y' }, { kind: 'ONSITE', quote: 'z' }]);
    expect(t).toBe('지원 전에 확인할 규정 · AI 사용·현장 참석');
    expect(t).not.toContain('판독');
    expect(clauseFoldTitle([])).toBe('지원 전에 확인할 규정 · AI 사용');
    expect(clauseFoldTitle([{ kind: 'TEAM', quote: '' }, { kind: 'ONSITE', quote: '' }, { kind: 'BUSINESS_AGE', quote: '' }, { kind: 'DUPLICATE_BENEFIT', quote: '' }]).split('·').length).toBeLessThanOrEqual(4);
  });
});

describe('AC-220 데이터 정합', () => {
  it('공모전 안 서포터즈·기자단·이벤트는 대외활동, 공모전 낱말이 있는 이벤트·후기 공모전은 그대로', () => {
    expect(refineCategory('공모전', '2027년 서대문구 SNS 서포터즈 모집')).toBe('대외활동');
    expect(refineCategory('공모전', '건강한겨레 어린이 기자단 모집')).toBe('대외활동');
    expect(refineCategory('공모전', '[EVENT] 별바다부산 유튜브 구독 이벤트')).toBe('대외활동');
    expect(refineCategory('공모전', '음주 기회비용 계산기 결과 인증 이벤트')).toBe('대외활동');
    // 12/22: 「○○ 모집」은 내는 작품·대회가 아니면 공모전이 아니다
    expect(refineCategory('공모전', '제12기 고용·산재보험 바로알리미 모집')).toBe('대외활동');
    expect(refineCategory('공모전', '제5기 공정병역 국민모니터단 모집')).toBe('대외활동');
    expect(refineCategory('공모전', '2027 한수원 아인슈타인클래스 18기 멘토 모집')).toBe('대외활동');
    expect(refineCategory('공모전', '[티앤씨재단] 2027년 공감인재 장학생 모집')).toBe('장학');
    expect(refineCategory('공모전', '대학생 연극 배우 오디션 모집')).toBe('공모전');
    expect(refineCategory('공모전', '2026 제주 국가유산 탐험 후기 공모전')).toBe('공모전');
    expect(refineCategory('공모전', '2026 귀뚜라미 AI 숏폼 영상 챌린지 | 온라인 참여 이벤트')).toBe('공모전');
    expect(refineCategory('공모전', '2026년 멘토링 수기공모전')).toBe('공모전');
    expect(refineCategory('지원사업', '서포터즈 지원사업')).toBe('지원사업');
  });
  it('제목 마감이 1~7일 이르면 당긴다, 아니면 그대로', () => {
    expect(titleDeadline('[대한적십자사]비대면 동네 환경정화 봉사활동(~11/30)', '2026-12-01')).toBe('2026-11-30');
    expect(titleDeadline('제15기 누리소통기자단 모집(~11/25 18시)', '2026-11-26')).toBe('2026-11-25');
    expect(titleDeadline('연말 공모(~12/31)', '2027-01-02')).toBe('2026-12-31');
    expect(titleDeadline('공모(~11/2)', '2026-11-02')).toBe('2026-11-02');
    expect(titleDeadline('공모(~10/2)', '2026-11-30')).toBe('2026-11-30'); // 7일 넘게 차이 = 오기 의심, 그대로
    expect(titleDeadline('공모전', '2026-11-30')).toBe('2026-11-30');
  });
  it('표시 제목에서 (~M/D…) 괄호를 뗀다', () => {
    expect(displayTitle('[대한적십자사]비대면 동네 환경정화 봉사활동(~11/30)')).toBe('[대한적십자사]비대면 동네 환경정화 봉사활동');
    expect(displayTitle('제15기 누리소통기자단 모집(~11/25 18시)')).toBe('제15기 누리소통기자단 모집');
  });
  it('refineListing은 분류·마감만 바꾸고 slug는 그대로', () => {
    const l = { slug: 's', name: 'SNS 서포터즈 모집(~11/30)', category: '공모전', deadline: '2026-12-01', tags: [] } as any;
    expect(refineListing(l)).toMatchObject({ slug: 's', category: '대외활동', deadline: '2026-11-30' });
  });
  it('일반 대상 = 대학생·청년·누구나 중 하나', () => {
    expect(isGeneralAudience({ tags: ['창업자'] } as any)).toBe(false);
    expect(isGeneralAudience({ tags: [] } as any)).toBe(false);
    expect(isGeneralAudience({ tags: ['창업자', '청년'] } as any)).toBe(true);
  });
});

describe('AC-216 트랙 저장 버튼', () => {
  it('저장 버튼은 btn secondary, 테두리형 상태 스타일 없음', () => {
    const h = renderPortfolio('web', 'university', Date.parse('2026-12-01T00:00:00+09:00'));
    expect(h).toMatch(/<button type="button" class="btn secondary" data-pf-save/);
  });
});

describe('AC-217 index.html 주소에서도 필터 되감기', () => {
  it('목록 칩 스크립트는 gk-apply 키에서 index.html을 뗀다', async () => {
    const { CHIP_SCRIPT } = await import('../src/infrastructure/chipScript.ts');
    expect(CHIP_SCRIPT).toContain("'gk-apply:'+location.pathname.replace(/index\\.html$/,'')");
  });
});

// SPEC §48 — 검수 7회차 반영
describe('§48', () => {
  it('AC-222 AI 규정을 못 찾으면 접힘 제목에서 뺀다', () => {
    expect(clauseFoldTitle([{ kind: 'ONSITE', quote: '' }] as any, false)).toBe('지원 전에 확인할 규정 · 현장 참석');
    expect(clauseFoldTitle([] as any, false)).toBe('지원 전에 확인할 규정');
    expect(clauseFoldTitle([] as any, true)).toBe('지원 전에 확인할 규정 · AI 사용');
  });
  it('AC-227 장식 글머리를 떼고 번호는 남긴다', async () => {
    const { quoteLines } = await import('../src/domain/displayText.ts');
    expect(quoteLines('■ 대학생 ■ 휴학생')).toEqual(['대학생', '휴학생']);
    expect(quoteLines('1) 가 2) 나')).toEqual(['1) 가', '2) 나']);
  });
});

describe('§49', () => {
  it('AC-229 사람 조건 없는 must be는 자격이 아니다', async () => {
    const { readClauses } = await import('../src/domain/clause.ts');
    const kinds = (q: string) => readClauses({ note: `원문 「${q}」`, gateQuote: null, gate: null, url: 'https://x.test/' } as any).clauses.map((c: any) => c.kind);
    expect(kinds('the product must be built from scratch during the competition period')).not.toContain('ELIGIBILITY');
    expect(kinds('Participants must be at least 18 years old to enter')).toContain('ELIGIBILITY');
    expect(kinds('You must be a student enrolled in a university')).toContain('ELIGIBILITY');
  });
});

describe('AC-233 주최 정리', () => {
  it('내부 메모·깨진 괄호를 걷는다', async () => {
    const { cleanOrganizer } = await import('../src/domain/listingQuality.ts');
    expect(cleanOrganizer('공고 미열람) — 우편 소인 접수. 경남신문 홈페이지 공고 열람 필요.')).toBeNull();
    expect(cleanOrganizer('Extriver Partners) — 현금 비율 미확정')).toBe('Extriver Partners');
    expect(cleanOrganizer('한중일3국협력사무국(T…')).toBe('한중일3국협력사무국');
    expect(cleanOrganizer('사)한국민화협회 보령지회')).toBe('사)한국민화협회 보령지회');
    expect(cleanOrganizer('Xavier School of Management (XLRI)')).toBe('Xavier School of Management (XLRI)');
    expect(cleanOrganizer('(주)오픈놀')).toBe('(주)오픈놀');
    expect(cleanOrganizer(null)).toBeNull();
  });
});

it('권역별 마지막 신청일을 적용하고 같은 URL의 새 회차나 다른 행은 보존한다',()=>{
  const l={name:'AI 창작대회',category:'공모전' as const,slug:'ai-2b1852be',url:'https://aichallenge4all.or.kr/competitions/ai-creative',deadline:'2026-12-31'};
  expect(refineListing(l).deadline).toBe('2026-08-09');
  expect(refineListing({...l,deadline:'2027-12-31'}).deadline).toBe('2027-12-31');
  expect(refineListing({...l,url:'https://example.org'}).deadline).toBe(l.deadline);
});
