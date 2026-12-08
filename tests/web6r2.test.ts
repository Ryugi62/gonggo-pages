// 12/08 웹 6회차 r1(72·막힘 1) 반영 — 찾기 규칙은 core 한 벌, 공고 주 버튼은 core ctaFor, 준비 화면 제목 2줄·빈 절 숨김·그래픽, 수상 후기 대회 고르기, 구독 혜택 목록.
// 순수 판정은 시험이, 화면 배선은 소스 검사가 잡는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ctaFor, titleNameFull, SCREEN_GRAPHIC, DRAFT_COPY, DRAFT_SUBSCRIPTION_BENEFITS, SUBSCRIPTION_BENEFITS, type Listing } from '@gonggokok/core';
import { findRows, isFit, cleanTitle, isTeamContest } from '../src/application/findFlow.ts';
import { draftView, freeNoticeFor, heroOf, type DraftResult } from '../src/application/draftFlow.ts';
import { moreSections } from '../src/application/frameBoard.ts';
import { awardCandidates, reviewBackOf } from '../src/application/awardFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const TODAY = '2026-12-08';
const row = (name: string, category: string, deadline: string | null, organizer: string | null = null) => ({ name, category, deadline, organizer });

describe('1 찾기 한 벌 — 문 쪽 복사본 0, core import', () => {
  it('findFlow.ts는 규칙을 core에서 다시 내보낸다(복사 정의 0)', () => {
    const s = src('src/application/findFlow.ts');
    expect(s).not.toMatch(/export function findRows/);
    expect(s).not.toMatch(/export function inDueRange/);
    expect(s).not.toMatch(/export function findQueryToSearch/);
    expect(s).not.toMatch(/const squash/);
    expect(s).toContain('findRules');
  });
  it('기본 목록은 한글 제목 공모전·대외활동이 먼저, 지원사업·영어 제목은 뒤, 오늘 마감은 맨 앞(core 26af404)', () => {
    const rows = [row('청년어촌정착 지원사업', '지원사업', '2026-12-09'), row('Roadies Quest', '공모전', '2026-12-09'), row('대학생 아이디어 공모전', '공모전', '2026-12-20'), row('오늘 마감 공모전', '공모전', TODAY)];
    const out = findRows(rows, { text: '', chip: 'all', sort: 'soon' }, TODAY).map((l) => l.name);
    expect(out[0]).toBe('오늘 마감 공모전');
    expect(out[1]).toBe('대학생 아이디어 공모전');
  });
  it('「AI」 검색은 Ukrainian에 걸리지 않는다(core matchesQuery 낱말 경계)', () => {
    const rows = [row('Best Ukrainian Startup', '공모전', '2026-12-20'), row('AI 아이디어 공모전', '공모전', '2026-12-21')];
    expect(findRows(rows, { text: 'AI', chip: 'all', sort: 'soon' }, TODAY).map((l) => l.name)).toEqual(['AI 아이디어 공모전']);
  });
  it('문 고유 것(isFit·cleanTitle·isTeamContest)은 남는다', () => {
    expect(typeof isFit).toBe('function'); expect(typeof cleanTitle).toBe('function'); expect(typeof isTeamContest).toBe('function');
  });
});

describe('2 공고 하나의 주 버튼 — core ctaFor', () => {
  it('금지 공고는 초안 켜짐이어도 준비 시작하기', () => {
    expect(ctaFor('FORBIDDEN', true)).toBe('이 대회로 준비 시작하기');
    expect(ctaFor('UNSTATED', true)).toBe('이 대회로 초안 만들기');
  });
  it('맞는 대회 카드·상세는 ctaFor(aiUse, DRAFT_ON)를 쓴다', () => {
    expect(src('src/components/StartPicks.astro')).toContain('ctaFor(');
    expect(src('src/pages/g/[slug].astro')).toContain('ctaFor(l.aiUse, DRAFT_ON)');
    expect(src('src/pages/g/[slug].astro')).not.toContain('picksCta(DRAFT_ON)');
  });
});

describe('7 무료 초안 예고 — 쓰기 전·금지 아닌 공고만', () => {
  it('아직 안 썼고 금지가 아니면 core draftFreeNotice 한 줄', () => {
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: [], slug: 'a' })).toBe(DRAFT_COPY.draftFreeNotice);
  });
  it('초안 꺼짐·AI 금지·이 대회에 이미 씀이면 null, 다른 대회에 썼으면 draftLocked(7회차 r1)', () => {
    expect(freeNoticeFor({ draft: false, aiUse: 'UNSTATED', opened: [], slug: 'a' })).toBeNull();
    expect(freeNoticeFor({ draft: true, aiUse: 'FORBIDDEN', opened: [], slug: 'a' })).toBeNull();
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: ['a'], slug: 'a' })).toBeNull();
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: ['b'], slug: 'a' })).toBe(DRAFT_COPY.draftLocked.split(' · ')[0]);   // 10회차: 바뀐 버튼 이유를 버튼 아래에서 한 번
  });
  it('카드·상세 화면에 예고 자리가 있다', () => {
    expect(src('src/components/StartPicks.astro')).toContain('pick-note');
    expect(src('src/components/DetailFit.astro')).toContain('freeNoticeFor');
    expect(src('src/layouts/Layout.astro')).toContain('cta-below');
  });
});

describe('3 준비 화면 제목 — 말줄임 없이 최대 2줄', () => {
  const long = '제12회 전국 대학생 인공지능 서비스 아이디어 공모전 본선 참가자 모집';
  it('초안 제목은 core titleNameFull(…로 자르지 않음)', () => {
    const ok: DraftResult = { kind: 'ok', preview: { heading: 'h', text: 't', truncated: false }, headings: ['h'] };
    const v = draftView({ ready: true, name: long, allowed: true, free: false, result: ok })!;
    expect(v.title).toContain(titleNameFull(long));
    expect(v.title).not.toContain('…');
  });
  it('제목은 CSS line-clamp 2', () => {
    const s = src('src/components/StartFrame.astro');
    expect(s).toMatch(/\.f-tn \{[^}]*display: inline/);   // 16회차: 이름+상태가 이어 흐른다(10회차 이름 줄·상태 줄 분리를 대체): 말줄임 대신 이름 줄(24자) + 상태 줄
  });
});

describe('5·8 핵심 그래픽 — 상태마다 하나, 맨 위', () => {
  it('A 📝 · B 🚫 · C 📑 · 열린 틀 📑 (core SCREEN_GRAPHIC)', () => {
    expect(heroOf('A')).toBe(SCREEN_GRAPHIC.draft);
    expect(heroOf('B')).toBe(SCREEN_GRAPHIC.ban);
    expect(heroOf('C')).toBe(SCREEN_GRAPHIC.frame);
    expect(heroOf(null)).toBe(SCREEN_GRAPHIC.frame);
  });
  it('준비 화면은 상태에 맞게 그림 주소를 바꾸고 상세는 🏆을 맨 위에 둔다', () => {
    expect(src('src/components/StartFrame.astro')).toContain('heroOf(');
    expect(src('src/pages/g/[slug].astro')).toContain('detailGraphicOf(l.category)');   // 19회차 r1: 분류별 그래픽 표 한 곳
  });
});

describe('4 준비 화면 「더 보기」 — 빈 절 0', () => {
  it('원문 없는 주최 목적·심사위원은 절째 숨긴다(주최 이름이 있으면 목적 절은 이름만)', () => {
    expect(moreSections({ purpose: { badge: null, organizer: null }, judges: { badge: null } })).toEqual({ purpose: false, judges: false });
    expect(moreSections({ purpose: { badge: null, organizer: '창원시' }, judges: { badge: null } })).toEqual({ purpose: true, judges: false });
    expect(moreSections({ purpose: { badge: '원문 인용', organizer: null }, judges: { badge: '원문 인용' } })).toEqual({ purpose: true, judges: true });
  });
  it('절 사이 여백 ≥24px와 숨김 배선', () => {
    const s = src('src/components/StartFrame.astro');
    expect(s).toContain('id="sec-purpose"');
    expect(s).toContain('id="sec-judges"');
    expect(s).toContain('moreSections(');
    expect(s).toMatch(/\.more-d section \{[^}]*margin-top: 32px/);
  });
});

describe('W1 수상 후기 — 공고 없이 열리면 대회 고르기', () => {
  const pool = [
    { slug: 'a', name: '가 공모전', organizer: '주최A', category: '공모전', deadline: '2026-12-20' },
    { slug: 'b', name: '나 해커톤', organizer: null, category: '해커톤', deadline: '2026-12-25' },
    { slug: 'c', name: '다 대외활동', organizer: null, category: '대외활동', deadline: null },
  ];
  it('검색어가 없으면 연 대회(최근순) → 저장한 대회, 중복 없이', () => {
    const out = awardCandidates(pool, ['a', 'b'], ['b', 'c'], '').map((l) => l.slug);
    expect(out).toEqual(['b', 'a', 'c']);
  });
  it('연 것·저장한 것이 풀에 없으면 건너뛴다', () => {
    expect(awardCandidates(pool, ['zzz'], [], '')).toEqual([]);
  });
  it('검색어가 있으면 풀 전체에서 core 검색 규칙으로', () => {
    expect(awardCandidates(pool, [], [], '해커톤').map((l) => l.slug)).toEqual(['b']);
  });
  it('뒤로 글자는 실제 돌아갈 곳과 같다', () => {
    expect(reviewBackOf('')).toEqual({ label: '이전으로', href: '/me/' });   // 10회차: 글자는 한 가지, 도착지는 주소가 맡는다
    expect(reviewBackOf('a', 'pick')).toEqual({ label: '이전으로', href: '/start/review/' });
    expect(reviewBackOf('a')).toEqual({ label: '이전으로', href: '/start/frame/?g=a' });
  });
  it('화면에 고르기 단계·빈 상태·「대회 찾아보기」가 있다', () => {
    const s = src('src/components/StartReview.astro');
    expect(s).toContain('어느 대회에서 받았어요?');   // 19회차 r1: 어미 통일
    expect(s).toContain('상을 받은 대회를 찾아 보세요');   // 11회차: 막다른 「대회 찾아보기」 버튼 대신 검색칸에서 바로 고른다
    expect(s).toContain('awardCandidates(');
    expect(s).not.toContain('이 공고를 찾지 못했어요</h2>\n    <p class="sub">추천에서');
  });
  it('빈 g의 준비 화면은 질문 대신 맞는 대회로 돌려보낸다', () => {
    const s = src('src/components/StartFrame.astro');   // 이동 대신 같은 화면에 맞는 대회 버튼(바로 이동하면 뒤로 가기가 이 화면으로 못 돌아온다 — walk 실측)
    expect(s).toContain('answered');
    expect(s).toContain('id="missing-title"');
    expect(s).toContain('<a class="cta" href="/start/picks/">{EMPTY_STATE.cta}</a>');
    expect(s).not.toContain("location.replace('/start/picks/'); return; }   // 공고 없이");
  });
});

describe('W2 카드 넘김 단서 — 다음 카드 끝 16px', () => {
  it('카드 폭 = 100% − 28px(간격 12 + 단서 16)', () => {
    expect(src('src/components/StartPicks.astro')).not.toMatch(/flex: 0 0 calc\(100% - 28px\)/);   // 8회차: 옆 넘김 단서 대신 아래 「다른 맞는 대회」 행
  });
});

describe('W3 구독 결정 — 무엇이 열리는지 목록', () => {
  it('초안 켜짐은 DRAFT_SUBSCRIPTION_BENEFITS, 아니면 SUBSCRIPTION_BENEFITS', () => {
    const s = src('src/components/StartSubscribeDecision.astro');
    expect(s).toContain('DRAFT_SUBSCRIPTION_BENEFITS');
    expect(s).toContain('SUBSCRIPTION_BENEFITS');
    expect(DRAFT_SUBSCRIPTION_BENEFITS.length).toBe(SUBSCRIPTION_BENEFITS.length);
  });
  it('가격·결제 글자는 끌어오지 않는다', () => {
    const s = src('src/components/StartSubscribeDecision.astro');
    expect(s).not.toContain('SUBSCRIBE_LABEL');
    expect(s).not.toMatch(/\d,\d{3}원/);
  });
});

describe('6 눌림·올림 반응', () => {
  it('목록 행(.item)·추천 카드(.pick)에 눌림 배경과 호버, 커서 pointer', () => {
    const l = src('src/layouts/Layout.astro');
    expect(l).toMatch(/\.item:active[^{]*\{[^}]*background: var\(--pressed\)/);
    expect(l).toMatch(/\.item, \.tile[^{]*\{[^}]*cursor: pointer|cursor: pointer[^}]*\.item/s);
    const p = src('src/components/StartPicks.astro');
    expect(p).toMatch(/\.pick:active \{[^}]*background: var\(--card\)/);   // 10회차: 흰 바탕 카드의 눌림은 한 단계 회색
    expect(p).toMatch(/\.pick:hover/);
  });
});

describe('타입 점검', () => {
  it('Listing 타입 import가 살아 있다', () => { const x: Pick<Listing, 'slug'> = { slug: 'a' }; expect(x.slug).toBe('a'); });
});
