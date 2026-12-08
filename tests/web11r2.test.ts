// 12/08 웹 11회차 r1(81점·막힘 0) — D 배지 한 줄·해 다른 마감 연도·후기 대회 고르기·잠긴 맛보기 제목·이름 전체 보조 줄·머리줄·링크 진입 뒤로·내 정보 맥락 한 줄.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { GHOSTWRITING_CONTEXT, NO_GHOSTWRITING, type Listing } from '@gonggokok/core';
import { formatDate } from '../src/domain/format.ts';
import { cardMeta, prepTitleParts, prepBackHref } from '../src/application/picksNav.ts';
import { draftView, DRAFT_LOCKED_STATUS, copyToast } from '../src/application/draftFlow.ts';
import { awardCandidates, reviewFrameOf } from '../src/application/awardFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');

describe('1 D 배지는 한 줄', () => {
  it('공통 배지는 줄바꿈 금지, 찾기 목록은 고정 폭 대신 최소 폭', () => {
    expect(src('src/layouts/Layout.astro')).toMatch(/\.bd \{[^}]*white-space: nowrap/);
    const f = src('src/components/FindScreen.astro');
    expect(f).not.toMatch(/#list-wrap \.bd \{[^}]*[^-]width: 56px/);
    expect(f).toMatch(/#list-wrap \.bd \{[^}]*min-width: 56px/);
  });
});

describe('2 해가 다른 마감엔 연도', () => {
  it('오늘과 해가 다르면 「2027년 9월 30일」, 같은 해는 그대로, 오늘을 모르면 그대로', () => {
    expect(formatDate('2027-09-30', '2026-12-08')).toBe('2027년 9월 30일(목)');
    expect(formatDate('2026-12-20', '2026-12-08')).toBe('12월 20일(일)');
    expect(formatDate('2027-09-30')).toBe('9월 30일(목)');
    expect(cardMeta({ deadline: '2027-09-30', organizer: '주최' }, '2026-12-08')).toBe('2027년 9월 30일(목) 마감 · 주최');
  });
  it('목록 행·상세·내 정보·찾기 스크립트가 오늘을 넘긴다', () => {
    for (const p of ['src/components/ListingItem.astro', 'src/components/RelatedRows.astro', 'src/components/FindScreen.astro', 'src/components/MeScreen.astro', 'src/pages/g/[slug].astro']) {
      expect(src(p), p).toMatch(/formatDate\([^)]*,\s*(?:today|generatedAt)\)/);
    }
  });
});

describe('3 후기 대회는 아무 대회나 찾아 고른다', () => {
  const pool = [
    { slug: 'a', name: '가 공모전', organizer: '나', category: '공모전', deadline: '2027-01-01' },
    { slug: 'b', name: '해커톤 대회', organizer: '다', category: '해커톤', deadline: null },
  ];
  it('연 대회가 없어도 검색으로 풀 전체에서 고른다(무료 소비 없는 후보)', () => {
    expect(awardCandidates(pool, [], [], '해커톤').map((l) => l.slug)).toEqual(['b']);
  });
  it('안 연 대회의 후기 틀은 사용 기록을 건드리지 않고 만든다', () => {
    const L: Listing = {
      slug: 'a', name: '가 공모전', category: '공모전', deadline: '2027-01-01', deadlineTime: null, rolling: false, url: 'https://ex.org/a',
      organizer: '나', prize: null, eligibilityQuote: null,
      constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null,
    };
    expect(reviewFrameOf(L, '2026-12-08').slug).toBe('a');
  });
  it('빈 상태에도 검색칸이 남고 「대회 찾아보기」 막다른 버튼은 없다', () => {
    const s = src('src/components/StartReview.astro');
    expect(s).not.toMatch(/\.find-search'\)!\.hidden = none/);
    expect(s).not.toContain('id="pick-empty-bar"');
    expect(s).toContain('reviewFrameOf');
    expect(s).toContain('openFrame');
  });
});

describe('4 잠긴 맛보기 제목은 맛보기라고 말한다', () => {
  const ok = { kind: 'ok', preview: { heading: '개요', text: '본문', truncated: true }, headings: ['개요', '다음'] } as const;
  it('무료를 쓴 뒤(free=false) A 제목 끝 = 맛보기, 열린 A는 「초안이에요」', () => {
    expect(DRAFT_LOCKED_STATUS).toBe('초안 맛보기예요');
    const locked = draftView({ ready: true, name: '가 공모전', allowed: true, free: false, result: ok })!;
    expect(locked.title).toBe('가 공모전 초안 맛보기예요');
    const open = draftView({ ready: true, name: '가 공모전', allowed: true, free: true, result: { ...ok, sections: [{ heading: 'h', body: 'b' }] } })!;
    expect(open.title).toContain('초안이에요');
  });
});

describe('5 이름은 한 줄(core 24자) + 전체 이름 보조 줄', () => {
  it('긴 이름은 전체를 아래 보조 줄로, 짧으면 보조 줄 없음', () => {
    const long = 'HAI! Hecto AI × Wallet 해커톤 2026 대학생 아이디어 공모전';
    const p = prepTitleParts(long, '{name} 초안이에요');
    expect(p.name.length).toBeLessThanOrEqual(24);
    expect(p.full).toBe(long);
    expect(prepTitleParts('짧은 대회', '{name} 준비 틀이에요').full).toBeNull();
    const s = src('src/components/StartFrame.astro');
    expect(s).toContain('f-tf');
    expect(s).not.toMatch(/\.f-tf \{[^}]*text-overflow/);
  });
});

describe('6 머리줄 「내 정보」는 모든 화면 · 링크 진입 뒤로', () => {
  it('bare 화면(필터·후기)에서도 머리줄을 숨기지 않는다, 내 정보 자신만 뺀다', () => {
    const l = src('src/layouts/Layout.astro');
    expect(l).not.toMatch(/bare \|\| path === '\/me\/'/);
    expect(l).toContain("path === '/me/'");
  });
  it('들어온 기록이 없으면 그 대회 상세로, 상세도 없으면 첫 화면', () => {
    expect(prepBackHref({ act: 'link', slug: 'a', answered: false, picksHref: '/start/picks/' })).toBe('/g/a/');
    expect(prepBackHref({ act: 'link', slug: 'a', answered: true, picksHref: '/start/picks/' })).toBe('/g/a/');
    expect(prepBackHref({ act: 'link', slug: '', answered: false, picksHref: '/start/picks/' })).toBe('/');
    expect(prepBackHref({ act: 'link', slug: '', answered: true, picksHref: '/start/picks/' })).toBe('/start/picks/');
    expect(prepBackHref({ act: 'back', slug: 'a', answered: false, picksHref: '/start/picks/' })).toBe('/start/picks/');
    expect(src('src/components/StartFrame.astro')).toContain('prepBackHref');
  });
});

describe('장부 남음 — 복사 뒤 다음 행동·위계·경고색·빈 곳', () => {
  it('복사 알림 = core 완료 글자 + 다음 행동 한 마디', () => {
    expect(copyToast('초안을 복사했어요', 'draft')).toBe('초안을 복사했어요');   // 15회차: 고정 안내와 같은 말을 되풀이하지 않는다
    expect(copyToast('틀을 복사했어요.', 'frame')).toBe('틀을 복사했어요 · 이제 문서에 붙여 칸을 채워 보세요');
    expect(src('src/components/StartFrame.astro')).toContain("copyToast(frameCopyDone, 'frame')");
  });
  it('상세 저장은 원문 버튼과 같은 회색 채움 버튼(23회차: 표 행과 다른 꼴)', () => {
    expect(src('src/components/DetailFit.astro')).toMatch(/\.fit-acts > \* \{[^}]*background: var\(--card\)/);
  });
  it('경고색은 금지 줄 하나만(「공식 아님」 배지는 회색)', () => {
    expect(src('src/components/StartFrame.astro')).toMatch(/\.src-badge\.default \{ background: var\(--card\)/);
  });
  it('첫 화면 그래픽은 가운데 정렬이되 제목 바로 아래(14회차 r1: 중간에 띄우지 않음), 내 정보 빈 상태는 작게', () => {
    expect(src('src/pages/index.astro')).toMatch(/\.home-art \{[^}]*margin: 0; align-self: center/);
    expect(src('src/components/MeScreen.astro')).not.toMatch(/#saved-empty img \{[^}]*width: 72px/);   // 12회차: 빈 상태는 세 문 한 규칙 — 가운데 96
  });
});

describe('7 내 정보 고지 위 해요체 맥락 한 줄', () => {
  it('GHOSTWRITING_CONTEXT 한 줄 + NO_GHOSTWRITING 바이트 유지, 라벨 「안내」는 걷는다', () => {
    const s = src('src/components/MeScreen.astro');
    expect(s).toContain('{GHOSTWRITING_CONTEXT}');
    expect(s).toContain('{NO_GHOSTWRITING}');
    expect(s).not.toContain('>안내<');
    expect(s.indexOf('{GHOSTWRITING_CONTEXT}')).toBeLessThan(s.indexOf('{NO_GHOSTWRITING}'));
    expect(GHOSTWRITING_CONTEXT).toBe('초안은 본인 경험으로 바꿔 쓰는 뼈대예요');
    expect(NO_GHOSTWRITING.length).toBeGreaterThan(10);
  });
});
