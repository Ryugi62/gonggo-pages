// 12/08 웹 8회차 r1(74점·막힘 1) + 3~8회차 누적 감점 — 준비 「이전으로」·잠김 화면·맞는 대회 한 꼴·호버 색·첫 화면 빈 띠.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildScreenCopy } from '@gonggokok/core';
import { draftView, lockedCtaHref, type DraftResult } from '../src/application/draftFlow.ts';
import { prepBackAction, prepBackLabel } from '../src/application/picksNav.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const ok: DraftResult = { kind: 'ok', preview: { heading: '문제 정의', text: '본문', truncated: true }, headings: ['문제 정의', '해결 방식'] };

describe('1 막힘 — 준비 화면 「이전으로」는 온 곳으로', () => {
  it('상세·맞는 대회·찾기에서 왔고 기록이 있으면 history.back', () => {
    expect(prepBackAction('/g/2027-503d9ac8/', 3)).toBe('back');
    expect(prepBackAction('/start/picks/', 2)).toBe('back');
    expect(prepBackAction('/find/', 5)).toBe('back');
  });
  it('구독 결정에서 왔으면 기록을 바꿔 이동(고리 0)', () => {
    expect(prepBackAction('/start/subscribe/', 4)).toBe('replace');
  });
  it('앞 기록이 없거나 다른 사이트면 링크 그대로(맞는 대회, 답 없으면 질문)', () => {
    expect(prepBackAction('', 1)).toBe('link');
    expect(prepBackAction('/g/x/', 1)).toBe('link');
  });
  it('글자는 한 가지 「이전으로」(10회차: 도착지가 달라도 글자는 같다, 도착지는 주소가 맡는다)', () => {
    expect(prepBackLabel('back', true)).toBe('이전으로');
    expect(prepBackLabel('link', true)).toBe('이전으로');
    expect(prepBackLabel('link', false)).toBe('이전으로');
  });
  it('화면이 판정 함수를 부른다', () => {
    const s = src('src/components/StartFrame.astro');
    expect(s).toContain('prepBackAction');
    expect(s).toContain('prepBackLabel');
  });
});

describe('2 잠김 화면 = SPEC 47줄 — 주 버튼 webCta + 혜택 목록', () => {
  const copy = buildScreenCopy(true);
  it('잠긴 맛보기 주 버튼은 prep.webCta', () => {
    const v = draftView({ ready: true, name: 'X', allowed: true, free: false, result: ok })!;
    expect(v.cta).toEqual({ kind: 'subscribe', label: copy.prep.webCta });
  });
  it('모바일은 바로 토스 앱 이어받기, PC는 QR이 있는 구독 결정 화면', () => {
    expect(lockedCtaHref({ isPC: false, decisionHref: '/d', continueHref: '/c' })).toBe('/c');
    expect(lockedCtaHref({ isPC: true, decisionHref: '/d', continueHref: '/c' })).toBe('/d');
  });
  it('잠김 화면에 혜택 목록(DRAFT_SUBSCRIPTION_BENEFITS)이 주 버튼 위에 있다', () => {
    const s = src('src/components/StartFrame.astro');
    expect(s).toContain('DRAFT_SUBSCRIPTION_BENEFITS');
    expect(s).toContain('id="draft-benefits"');
    expect(s.indexOf('id="draft-benefits"')).toBeLessThan(s.indexOf('id="draft-bar"'));
  });
});

describe('3 맞는 대회 = 카드 1장 + 「다른 맞는 대회」 행(옆 넘김·점 0)', () => {
  const s = src('src/components/StartPicks.astro');
  it('옆 넘김·점·화살표·다음 카드 조각이 없다', () => {
    expect(s).not.toContain('id="pager"');
    expect(s).not.toContain('id="dots"');
    expect(s).not.toContain('scroll-snap');
    expect(s).not.toContain('stepPick');
  });
  it('지금 카드 아래 「다른 맞는 대회」 행, 누르면 그 대회가 카드로', () => {
    expect(s).toContain('id="more-picks"');
    expect(s).toContain('goTo(k)');
  });
});

describe('4 PC 카드 올림 색은 한 단계 옅은 배경', () => {
  const s = src('src/components/StartPicks.astro');
  it('.pick:hover가 진한 회색(--pressed)이 아니다', () => {
    const m = s.match(/\.pick:hover \{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m![1]).not.toContain('--pressed');
    expect(s).not.toMatch(/\.pick \.t a:hover \{ text-decoration: underline/);
  });
});

describe('5 첫 화면 위 빈 띠 0', () => {
  it('제목이 머리줄 바로 아래부터(가운데 정렬 아님)', () => {
    const s = src('src/pages/index.astro');
    const m = s.match(/\.home-hero \{([^}]*)\}/)!;
    // 17회차 r1(−2·토스다움 −1): 그래픽 끝~주 버튼 빈칸 49% → 25% 이하라서 묶음을 세로 가운데로(위 빈 띠는 아래 padding-bottom 96으로 절반 이하)
    expect(m[1]).toContain('justify-content: center');
    expect(m[1]).toContain('padding-bottom: 0');   // 21회차 r1: 히어로 높이에서 하단 바 몫을 빼서(min-height) 아래 padding은 0
  });
});

describe('7 대필 고지는 사용자 규칙 — 바이트 유지', () => {
  it('내 정보는 core NO_GHOSTWRITING을 그대로 쓴다', () => {
    expect(src('src/components/MeScreen.astro')).toContain('{NO_GHOSTWRITING}');
  });
});
