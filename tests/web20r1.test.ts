// 12/08 웹 20회차 r1(84점·막힘 0) — 다른 대회 먼저 볼게요 도착·고정 바 한 꼴·준비 머리 이름 한 번·상시 카드·PC 호버·잠긴 C·자물쇠.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { cardMeta, prepTitleShown } from '../src/application/picksNav.ts';

const src = (p: string) => readFileSync(p, 'utf8');


describe('3 하단 고정 바는 한 곳(Layout .cta-bar)에서 윗선·흰 띠 한 꼴', () => {
  const layout = src('src/layouts/Layout.astro');
  it('전역 .cta-bar가 윗선과 불투명 흰 바탕을 갖는다', () => {
    const rule = layout.split('\n').find((l) => /^\s*\.cta-bar \{/.test(l)) ?? '';
    expect(rule).toContain('border-top: 1px solid var(--line)');
    expect(rule).not.toContain('linear-gradient');
  });
  it('보조 줄이 붙은 맞는 대회 바는 본문 아래 여백이 바 높이 + 24', () => {
    expect(src('src/components/StartPicks.astro')).toMatch(/#pick-note:not\(\[hidden\]\)\) \{ padding-bottom: 136px/);
  });
  it('화면마다 같은 바 꼴을 다시 쓰지 않는다(복붙 0)', () => {
    expect(src('src/components/StartPicks.astro')).not.toMatch(/\.cta-bar \{ background/);
    expect(src('src/components/StartFrame.astro')).not.toContain('.cta-bar.frame-bar, .cta-bar#locked-bar');
    expect(src('src/components/StartReview.astro')).not.toContain('#review ~ .cta-bar.frame-bar');
    expect(src('src/components/TeamProfile.astro')).not.toMatch(/#cta-bar \{ background/);
  });
});

describe('4 준비 머리 이름은 한 곳', () => {
  it('잘리지 않은 전체 이름이 제목에 있고 전체 이름 줄은 없다', () => {
    const long = 'HAI! Hecto AI × Wallet Hackathon 2026 대학생 아이디어 공모전 본선';
    const p = prepTitleShown(long);
    expect(p.full).toBeNull();
    expect(p.name.length).toBeGreaterThan(24);
    expect(prepTitleShown('짧은 대회')).toEqual({ name: '짧은 대회', full: null });
  });
});

describe('5 상시 카드는 「상시」 세 번이 아니다', () => {
  it('마감 없으면 주최만, 둘 다 없으면 빈 글자', () => {
    expect(cardMeta({ deadline: null, organizer: '한국콘텐츠진흥원' })).toBe('한국콘텐츠진흥원');
    expect(cardMeta({ deadline: null, organizer: null })).toBe('');
  });
  it('마감이 있으면 그대로', () => {
    expect(cardMeta({ deadline: '2026-12-25', organizer: '주최' }, '2026-12-08')).toContain('마감 · 주최');
  });
});

describe('6 PC 호버·잠긴 C', () => {
  it('다른 맞는 대회 행 호버는 열 밖으로 나가는 outline이 없다', () => {
    const picks = src('src/components/StartPicks.astro');
    expect(picks).toMatch(/#more-list \.row:hover[^}]*outline: 0/);
    expect(picks).toMatch(/#more-list \.row:active[^}]*outline: 0/);
  });
});

