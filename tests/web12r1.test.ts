// 12/08 웹 12회차 r1 — 세 문 차이 0(돌아온 사용자 지름길·행 「바꿔 보기」·무료 소진 주 버튼) + 장부 남음 3줄(그래픽 한 규칙·필터 칩 켜짐·내 정보 주 버튼) + 연도·대회/공고.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SCREEN_COPY, ctaFor, DRAFT_COPY } from '@gonggokok/core';
import { returningShortcut, RETURN_CTA, RETURN_FIX_LINK, meCtaFor } from '../src/application/returning.ts';
import { appliedChip } from '../src/application/findFlow.ts';
import { ctaLabelFor, freeNoticeFor } from '../src/application/draftFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const ANS = JSON.stringify({ situation: 'student', interest: 'it', goal: 'prize' });

describe('1 돌아온 사용자 지름길(미니앱 85d7eba와 같은 꼴)', () => {
  it('답이 저장돼 있으면 「내 맞는 대회 보기」 → 질문 없이 맞는 대회(13회차: 「답 고치기」 링크는 맞는 대회 화면으로 옮김)', () => {
    const s = returningShortcut(ANS);
    expect(s).toEqual({ cta: '내 맞는 대회 보기', href: '/start/picks/' });
    expect(RETURN_CTA).toBe('내 맞는 대회 보기');
    expect(RETURN_FIX_LINK).toBe('답 고치기');
  });
  it('답이 없거나 깨졌거나 일부만 있으면 null(지금 그대로)', () => {
    expect(returningShortcut(null)).toBeNull();
    expect(returningShortcut('')).toBeNull();
    expect(returningShortcut('{깨짐')).toBeNull();
    expect(returningShortcut(JSON.stringify({ situation: 'student' }))).toBeNull();
  });
  it('첫 화면 스크립트가 이 판정으로 주 버튼·글자 링크를 바꾼다', () => {
    const s = src('src/pages/index.astro');
    expect(s).toContain('returningShortcut');
    expect(s).toContain('gk_intake');
  });
});

describe('2 맞는 대회 「다른 맞는 대회」 행 — 오른쪽 「바꿔 보기」', () => {
  it('행 글자는 core rowAction, 꺾쇠는 카드에만', () => {
    expect(SCREEN_COPY.picks.rowAction).toBe('바꿔 보기');
    const s = src('src/components/StartPicks.astro');
    expect(s).toMatch(/rowAction/);
    // 세 문 결정(14): 회색 작은 글자가 아니라 파란 글자 버튼 꼴(13px 600, 토스 텍스트 버튼), 행 이름은 말줄임 없이 두 줄 허용
    expect(s).toMatch(/#more-list \.row-act \{[^}]*font-size: 13px; font-weight: 600; color: var\(--brand-text\)/);
    expect(s).not.toMatch(/#more-list[^{]*\{[^}]*text-overflow: ellipsis|#more-list[^{]*\{[^}]*white-space: nowrap/);
    expect(s).toMatch(/\.row-act[^{]*\{[^}]*min-height: 44px/);
    expect(s).toMatch(/\.row-act:active|\.row:active \.row-act/);
    const rowFn = s.slice(s.indexOf('const paintMore'), s.indexOf('const setActive'));
    expect(rowFn).not.toMatch(/<svg|Chevron|class="go"/);
    expect(s).toMatch(/<svg class="go"/);   // 카드 꺾쇠 유지
  });
});

describe('3 무료를 다른 대회에 쓴 뒤 주 버튼', () => {
  const o = { draft: true, aiUse: 'UNSTATED', opened: ['other'], slug: 'this' };
  it('주 버튼 = core ctaFor(…, true) 「이 대회 첫 항목만 보기」, 아래 한 줄 = draftLocked', () => {
    expect(ctaLabelFor(o)).toBe(ctaFor('UNSTATED', true, true));
    expect(ctaLabelFor(o)).toBe('이 대회 첫 항목만 보기');
    expect(freeNoticeFor(o)).toBe(DRAFT_COPY.draftLocked.split(' · ')[0]);   // 16회차: 앞 반쪽만
  });
  it('무료를 바로 이 대회에 쓴 채 돌아오면 「이 대회 초안 다시 보기」(core ctaFor 4번째 인자), AI 금지·초안 꺼짐은 그대로', () => {
    const here = { draft: true, aiUse: 'UNSTATED', opened: ['this'], slug: 'this' };
    expect(ctaLabelFor(here)).toBe(ctaFor('UNSTATED', true, false, true));
    expect(ctaLabelFor(here)).toBe('이 대회 초안 다시 보기');
    expect(freeNoticeFor(here)).toBeNull();
    expect(ctaLabelFor({ ...here, aiUse: 'FORBIDDEN' })).toBe('이 대회로 준비 시작하기');
    expect(ctaLabelFor({ ...here, draft: false })).not.toBe('이 대회 초안 다시 보기');
  });
  it('원고 블록 라벨은 core DRAFT_COPY.draftBlockLabel — 화면에 직접 쓴 「초안 원고」 0', () => {
    expect(DRAFT_COPY.draftBlockLabel).toBe('예시 문장');
    const s = src('src/components/StartFrame.astro');
    expect(s).not.toMatch(/>초안 원고<|= '초안 원고'/);
    expect(s).not.toContain('DRAFT_BLOCK_LABEL');   // 14회차 결정 E: 블록 머리에 같은 이름을 또 그리지 않는다(항목 소제목 한 번)
  });
  it('맞는 대회·상세 둘 다 같은 함수로 글자와 한 줄을 채우고, 세 번째 별칭이 없다', () => {
    for (const p of ['src/components/StartPicks.astro', 'src/components/DetailFit.astro']) {
      const s = src(p);
      expect(s, p).toMatch(/ctaLabelFor(?:Card)?\(/);   // 19회차 r1: 맞는 대회는 초안 유무를 더한 ctaLabelForCard(안에서 ctaLabelFor를 부른다)
      expect(s, p).toMatch(/freeNoticeFor(?:Card)?\(/);
    }
    expect(src('src/layouts/Layout.astro')).toContain('cta-free-notice');   // 상세의 아래 한 줄 자리(DetailFit이 채운다)
  });
});

describe('4 그래픽 한 규칙 · 필터 칩 · 내 정보 주 버튼', () => {
  it('첫 화면만 96 가운데', () => {
    const i = src('src/pages/index.astro');
    expect(i).toMatch(/class="home-art"[^>]*width="96" height="96"/);
    expect(i).toMatch(/\.home-art \{[^}]*width: 96px; height: 96px/);
  });
  it('첫 화면(844)에서 허브가 보이지 않아 하단 주 버튼이 숨지 않는다 — 머리줄 아래 히어로가 한 화면을 채운다(직접 조작: 탭 시간 초과로 발견)', () => {
    const i = src('src/pages/index.astro');
    expect(i).toMatch(/\.home-hero \{[^}]*min-height: calc\(100dvh - 81px\);/);   // U9 ②: 히어로가 한 화면을 다 채워 허브는 844 밖
    expect(i).not.toMatch(/100dvh - 81px - 148px/);
  });
  it('나머지 화면은 제목 위 왼쪽 40(구독 결정), 빈·오류 상태는 가운데 96(내 정보 포함)', () => {
    const d = src('src/components/StartSubscribeDecision.astro');
    expect(d).toMatch(/class="sd-hero"[^>]*width="40" height="40"/);
    expect(d).toMatch(/\.sd-hero \{[^}]*margin: 0 0 12px/);
    const m = src('src/components/MeScreen.astro');
    expect(m).not.toMatch(/#saved-empty img \{[^}]*72px/);
  });
  it('필터에서 고른 값(분류·마감 범위)이 결과 위 칩에 켜진다 — 칩에 없는 분류는 같은 칸에 합쳐 5개를 넘기지 않는다', () => {
    expect(appliedChip({ text: '', chip: 'all', sort: 'soon', due: 'all' })).toBeNull();
    expect(appliedChip({ text: '', chip: 'contest', sort: 'soon', due: 'all' })).toBeNull();   // 보이는 칩이 켜진다
    expect(appliedChip({ text: '', chip: 'hackathon', sort: 'soon', due: 'all' })).toEqual({ label: '해커톤', clear: { chip: 'all' } });
    expect(appliedChip({ text: '', chip: 'contest', sort: 'soon', due: 'week' })).toEqual({ label: '이번 주', clear: { due: 'all' } });
    expect(appliedChip({ text: '', chip: 'activity', sort: 'soon', due: 'month' })).toEqual({ label: '대외활동 · 이번 달', clear: { chip: 'all', due: 'all' } });
  });
  it('찾기 화면이 appliedChip으로 칩을 더 그린다', () => {
    const s = src('src/components/FindScreen.astro');
    expect(s).toContain('appliedChip');
    expect(s).toContain('id="applied"');
  });
  it('내 정보 주 버튼은 늘 하나 — 답이 있으면 「내 맞는 대회 보기」, 없으면 「나한테 맞는 대회 보기」', () => {
    expect(meCtaFor(ANS)).toEqual({ label: '내 맞는 대회 보기', href: '/start/picks/' });
    expect(meCtaFor(null)).toEqual({ label: '나한테 맞는 대회 보기', href: '/start/' });
    const s = src('src/components/MeScreen.astro');
    expect(s).not.toMatch(/\$\('saved-bar'\)\.hidden = true/);
    expect(s).toContain('meCtaFor');
    expect(s).not.toMatch(/<div class="cta-bar" id="saved-bar" hidden>/);
  });
});

describe('5 날짜에 연도 — 마감일은 오늘을 넘겨 해가 다르면 연도', () => {
  it('마감 날짜를 부르는 자리는 모두 오늘(today·generatedAt)을 넘긴다', () => {
    for (const p of ['src/pages/g/[slug]/read.astro', 'src/components/ClauseCollection.astro', 'src/pages/check.astro', 'src/domain/readFacts.ts', 'src/domain/aiCitation.ts']) {
      const s = src(p);
      const calls = s.match(/formatDate\([^()]*(?:\([^()]*\)[^()]*)*\)/g) ?? [];
      const bare = calls.filter((c) => /deadline|r\.d\b/.test(c) && !/,\s*\w+\)$/.test(c));
      expect(bare, p).toEqual([]);
    }
  });
});

describe('6 화면 글자는 「대회」, 원문 링크만 「공고 원문 보기」', () => {
  it('흐름 화면에서 「공고」가 남은 자리는 원문 링크뿐', () => {
    const files = ['StartFrame', 'StartReview', 'DetailFit', 'FindScreen', 'MeScreen', 'StartPicks'].map((n) => `src/components/${n}.astro`);
    for (const p of files) {
      const body = src(p).split('\n').filter((l) => !/^\s*(\/\/|\/\*|\*|<!--)/.test(l)).map((l) => l.replace(/\/\*.*?\*\//g, '').replace(/\s\/\/ .*$/, '').replace(/\{\/\*.*?\*\/\}/g, '')).join('\n');
      const bad = body.match(/[^\n]{0,20}공고(?!콕| 원문|원문)[^\n]{0,10}/g)?.filter((x) => !/원문 공고|공고콕|이 공고 (이름|준비 틀이 바로|가 바로)|이 공고가 바로/.test(x)) ?? [];   // 잠긴 화면 도착 글자는 core 앱 열기 버튼(「이 공고 준비 틀 열기」, 시험 고정)과 한 쌍 — core 쪽 글자 변경 때 같이 바꾼다
      expect(bad, p).toEqual([]);
    }
    expect(src('src/pages/g/[slug].astro')).not.toMatch(/<h2 id="rel-h">비슷한 공고<\/h2>/);
  });
});
