// 세 문 통일 U5·U6(화면명세 §7 찾기 · §8 상세 · §9~10 저장·내 정보 · §11 빈·오류) — 순수 규칙 + 화면 소스 규칙.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SCREEN_COPY, EMPTY_STATE, HEADER_ICON, NO_GHOSTWRITING, picksCta, buildScreenCopy, ERROR_LINE, type Listing, type Conditions } from '@gonggokok/core';
import { findRows, isTeamContest, FIND_CHIPS, chipOfListing, type FindQuery } from '../src/application/findFlow.ts';
import { parseSaved, toggleSaved, savedRows, SAVED_KEY } from '../src/application/savedFlow.ts';
import { fitView } from '../src/application/detailFit.ts';
import { ARCHIVED_PAGES, archivedPathsIn } from '../src/application/archivedPages.ts';
import * as draftFlow from '../src/application/draftFlow.ts';

const read = (p: string) => readFileSync(p, 'utf8');
const base: Listing = {
  slug: 'a', name: '알파 공모전', category: '공모전', deadline: '2026-12-20', deadlineTime: null, rolling: false, url: 'https://x.kr/a',
  organizer: '가나다재단', prize: '100만원', eligibilityQuote: '대한민국 대학(원)생 누구나', clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null,
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true },
};
const L = (o: Partial<Listing>): Listing => ({ ...base, ...o });
const q = (o: Partial<FindQuery> = {}): FindQuery => ({ text: '', chip: 'all', sort: 'soon', ...o });
const TODAY = '2026-12-07';

describe('U5 찾기 — 칩 ≤5 · 검색 · 순서', () => {
  const rows = [
    L({ slug: 'c1', name: '봄 공모전', deadline: '2026-12-30' }),
    L({ slug: 'c2', name: '해커톤 대회', category: '해커톤', deadline: '2026-12-10', organizer: '코드재단' }),
    L({ slug: 's1', name: '청년 창업 지원사업', category: '지원사업', deadline: '2026-12-15', organizer: '중기부' }),
    L({ slug: 'r1', name: '상시 대외활동', category: '대외활동', deadline: null, rolling: true }),
    L({ slug: 'old', name: '지난 공모전', deadline: '2026-12-01' }),
  ];
  it('칩은 전체·공모전·지원사업 + 순서 = 4개(≤5), 글자는 core', () => {
    expect(FIND_CHIPS.map((c) => c.id)).toEqual(['all', 'contest', 'support']);
    expect(FIND_CHIPS.map((c) => c.label)).toEqual([SCREEN_COPY.find.chipAll, SCREEN_COPY.find.chipContest, SCREEN_COPY.find.chipSupport]);
    expect(FIND_CHIPS.length + 1).toBeLessThanOrEqual(5);
  });
  it('전체는 마감 지난 것을 뺀 마감 임박순, 상시는 뒤 — 기본 목록은 한글 제목 학생용(공모전·대외활동·해커톤)이 먼저, 지원사업은 그 뒤(core 12/08)', () => {
    expect(findRows(rows, q(), TODAY).map((l) => l.slug)).toEqual(['c2', 'c1', 'r1', 's1']);
  });
  it('순서 토글 = 마감 늦은 순(상시는 여전히 학생용 안 맨 뒤, 지원사업은 그 뒤)', () => {
    expect(findRows(rows, q({ sort: 'late' }), TODAY).map((l) => l.slug)).toEqual(['c1', 'c2', 'r1', 's1']);
  });
  it('공모전 칩은 공모전만(해커톤은 전체에만, 12/07 재검수), 지원사업 칩은 지원사업만', () => {
    expect(findRows(rows, q({ chip: 'contest' }), TODAY).map((l) => l.slug)).toEqual(['c1']);
    expect(findRows(rows, q({ chip: 'support' }), TODAY).map((l) => l.slug)).toEqual(['s1']);
    expect(chipOfListing(L({ category: '대외활동' }))).toBe('activity');   // 5회차: 필터 페이지 분류에 대외활동(결과 위 칩은 그대로 3개)
    expect(chipOfListing(L({ category: '해커톤' }))).toBe('hackathon');   // core 37a32c6: 필터 분류에 해커톤
  });
  it('검색칸은 이름·주최를 공백 없이 대소문자 무시로 찾는다', () => {
    expect(findRows(rows, q({ text: '코드 재단' }), TODAY).map((l) => l.slug)).toEqual(['c2']);
    expect(findRows(rows, q({ text: '창업' }), TODAY).map((l) => l.slug)).toEqual(['s1']);
    expect(findRows(rows, q({ text: '없는말' }), TODAY)).toEqual([]);
  });
});

describe('U5 팀 대회 판별 — TEAM 조항에 팀 참가 문장이 있고 고용 인원 말이 아닐 때', () => {
  const t = (quote: string, category: Listing['category'] = '공모전') => L({ category, clauses: [{ kind: 'TEAM', quote }] });
  it('팀 참가 문장이면 참, 조항이 없으면 거짓', () => {
    expect(isTeamContest(t('개인 또는 3인 이내 팀'))).toBe(true);
    expect(isTeamContest(t('팀 구성 참여 가능, 최대 4인', '해커톤'))).toBe(true);
    expect(isTeamContest(L({}))).toBe(false);
  });
  it('근로자 5인 이상 같은 고용 문장·지원사업은 팀 대회가 아니다', () => {
    expect(isTeamContest(t('신청일 기준 근로자 5인 이상 고용 기업'))).toBe(false);
    expect(isTeamContest(t('팀 참여 가능', '지원사업'))).toBe(false);
  });
});

describe('U5·U6 저장 — localStorage 한 키, 마감 가까운 순', () => {
  it('키 이름과 파싱(망가진 값은 빈 목록)', () => {
    expect(SAVED_KEY).toBe('gk_saved');
    expect(parseSaved('["a","b"]')).toEqual(['a', 'b']);
    expect(parseSaved('{"x":1}')).toEqual([]);
    expect(parseSaved(null)).toEqual([]);
    expect(parseSaved('["a",3,"a"]')).toEqual(['a']);
  });
  it('토글: 없으면 넣고 있으면 뺀다', () => {
    expect(toggleSaved([], 'a')).toEqual(['a']);
    expect(toggleSaved(['a', 'b'], 'a')).toEqual(['b']);
  });
  it('저장 행은 마감이 가까운 순, 상시는 뒤, 마감되어 사라진 것은 뺀다', () => {
    const pool = [L({ slug: 'a', deadline: '2026-12-30' }), L({ slug: 'b', deadline: '2026-12-10' }), L({ slug: 'c', deadline: null, rolling: true })];
    expect(savedRows(['a', 'c', 'gone', 'b'], pool).map((l) => l.slug)).toEqual(['b', 'a', 'c']);
  });
});

describe('U5 상세 판정 — 내 조건이면 낼 수 있어요 + 원문 한 줄', () => {
  const cond: Conditions = { status: '대학생', field: '무관', goals: ['상금'], hoursPerWeek: 5, mode: '대면 가능', region: '', age: null } as unknown as Conditions;
  it('조건이 없으면 「원문에서 한 번 더 확인해 주세요」 + 원문 한 줄', () => {
    const v = fitView(base, null);
    expect(v.line).toBe(SCREEN_COPY.detail.check);
    expect(v.quote).toContain('대학(원)생');
  });
  it('조건이 맞으면 core detail.fit 글자 그대로', () => {
    const v = fitView(L({ constraints: { ...base.constraints, studentOnly: true } }), cond);
    expect(v.verdict).toBe('맞음');
    expect(v.line).toBe(SCREEN_COPY.detail.fit);
  });
  it('안 맞음인데 원문 자격 문장이 없으면 안 맞는다고 단정하지 않고 확인해 달라고만 한다', () => {
    const c = { ...cond, status: '예비창업' } as unknown as Conditions;
    const v = fitView(L({ eligibilityQuote: null, constraints: { ...base.constraints, studentOnly: true, business: ['사업자'] } }), c);
    if (v.verdict === '안 맞음') expect(v.line).toBe(SCREEN_COPY.detail.check);
    expect(v.line).not.toContain('원문에 자격 문장 없음');
  });
  it('원문 자격 문장이 없으면 quote는 null', () => {
    expect(fitView(L({ eligibilityQuote: null }), null).quote).toBeNull();
  });
});

describe('U6 보관 5종 — ARCHIVED_PAGES 한 곳', () => {
  it('5종(/pro/ · /digest/ · /clauses/ai·duplicate · /solo/ · /ai-ok/)', () => {
    expect(ARCHIVED_PAGES.map((p) => p.prefix)).toEqual(['/pro/', '/digest/', '/clauses/ai/', '/clauses/duplicate/', '/solo/', '/ai-ok/']);
  });
  it('주 흐름 소스에 보관 주소로 가는 링크가 없다(탐지 함수)', () => {
    expect(archivedPathsIn('<a href="/find/">x</a><a href="/digest/2026-12-07/">y</a>')).toEqual(['/digest/2026-12-07/']);
    expect(archivedPathsIn('<a href="/c/contest/">x</a>')).toEqual([]);
  });
});

describe('정리 — 임시 글자 교체', () => {
  it('draftFlow의 임시 글자 상수는 없고 core prep.copyDone·subscribe.back을 쓴다', () => {
    expect('DRAFT_WEB_LINES' in draftFlow).toBe(false);
    expect(buildScreenCopy(true).prep.copyDone).toBe('초안을 복사했어요');
    expect(SCREEN_COPY.subscribe.back).toBe('이전으로');
    expect(read('src/components/StartSubscribeDecision.astro')).not.toContain('>이전으로<');
    expect(read('src/components/StartSubscribeDecision.astro')).toContain('<BackLine');   // 10회차: 뒤로 글자는 BackLine(BACK_LABEL) 한 곳
    expect(read('src/components/StartFrame.astro')).toContain('copyDone');
  });
});

describe('U5 찾기 화면 소스', () => {
  const f = read('src/components/FindScreen.astro');
  it('찾기 페이지는 FindScreen을 쓴다(번들 스크립트는 domain·application만)', () => { expect(read('src/pages/find/index.astro')).toContain('<FindScreen'); });
  it('core 글자만 · 필터 시트·모달 0 · 칩은 FIND_CHIPS', () => {
    expect(f).toContain('SCREEN_COPY.find');
    expect(f).toContain('FIND_CHIPS');
    expect(f).not.toMatch(/FilterSheet|filter-sheet|role="dialog"|<dialog/);
    for (const s of [SCREEN_COPY.find.search!, SCREEN_COPY.find.chipAll!, SCREEN_COPY.find.chipSort!]) expect(f, s).not.toMatch(new RegExp(`>${s}<|"${s}"|'${s}'`));
  });
  it('상세에서 돌아오면 위치·검색·칩 유지(sessionStorage) · 맨 위로는 Layout 공용', () => {
    expect(f).toContain('sessionStorage');
    expect(f).toContain('scrollTo');
    expect(read('src/layouts/Layout.astro')).toContain('aria-label="맨 위로"');
  });
  it('빈 결과는 공통 꼴 — 3D 하나 + 한 줄 + 「나한테 맞는 대회 보기」', () => {
    expect(f).toContain('EMPTY_STATE');
    expect(f).toContain('ERROR_LINE');
  });
  it('내 조건 맞아요 배지는 칩이 아니라 행 배지', () => {
    expect(f).toContain('FIND_COPY.mine');
    expect(f).not.toMatch(/FIND_CHIPS[^\n]*mine/);
  });
});

describe('U5 상세 소스', () => {
  const g = read('src/pages/g/[slug].astro');
  it('주 버튼 = picksCta() 하나, 원문은 글자 링크 detail.source, 저장 토글, 팀 대회만 팀원 찾기', () => {
    expect(g).toContain('ctaFor(');
    expect(g).toContain('<DetailFit');
    expect(g).toContain('isTeamContest');
    const d = read('src/components/DetailFit.astro');
    expect(d).toContain('DETAIL_COPY.source');
    expect(d).toContain('SAVED_KEY');
    for (const s of [SCREEN_COPY.detail.source!, SCREEN_COPY.detail.save!]) expect(d, s).not.toMatch(new RegExp(`>${s}<|'${s}'`));
    expect(g).not.toContain("label: '원문 공고 보기'");
    expect(picksCta()).not.toContain('원문');
  });
  it('공유 모드 상세 분기 없음', () => {
    expect(g).not.toMatch(/src=web|mode=share|shared/);
  });
});

describe('U6 내 정보·404 소스', () => {
  const m = read('src/components/MeScreen.astro');
  it('행 5개 글자는 core me 키 · NO_GHOSTWRITING 전문 한 줄은 core import', () => {
    for (const k of ['savedRow', 'answersRow', 'subRow', 'cancelRow']) expect(m, k).toContain(`ME.${k}`);   // alertRow는 알림이 생길 때까지 숨긴다(5회차 r1)
    expect(m).toContain('NO_GHOSTWRITING');
    expect(m).not.toContain(NO_GHOSTWRITING);
  });
  it('저장한 대회가 첫 줄이고 빈 상태는 공통 꼴, 질문 다시는 /start/, 구독은 구독 결정', () => {
    expect(m.indexOf('ME.savedRow')).toBeLessThan(m.indexOf('ME.answersRow'));
    expect(m).toContain('EMPTY_STATE');
    expect(m).toContain('/start/');
    expect(m).toContain('/start/subscribe/');
    expect(m).toContain('SAVED_KEY');
    expect(m).not.toContain(`'${SAVED_KEY}'`);
  });
  it('404는 공통 빈·오류 꼴(3D·한 줄·나한테 맞는 대회 보기)', () => {
    const n = read('src/pages/404.astro');
    expect(n).toContain('EMPTY_STATE');
    expect(n).not.toContain('접수 중인 공고 보기');
    expect(EMPTY_STATE.cta).toBe(SCREEN_COPY.home.cta);
  });
  it('머리줄 아이콘 라벨은 내 정보', () => {
    expect(HEADER_ICON.label).toBe('내 정보');
    expect(existsSync('src/pages/me/index.astro')).toBe(true);
    expect(ERROR_LINE).toContain('다시');
  });
});
