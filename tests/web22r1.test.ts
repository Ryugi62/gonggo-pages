// 12/08 웹 22회차 r1(82점·막힘 0) — 음수 margin 0 · 무료를 쓴 대회 이름 · 첫 화면 분류 먼저 · 출구 한 꼴 · AI 금지 한 꼴 · 접힘 제목 · 저장·원문 · 후기 틀 안내 · 빈 상태 면책 · 마감 한 번.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { freeNoticeFor, prepLockLineFor, usedNameOf, FREE_OPENED_ROW_LINE, AI_BAN_BADGE } from '../src/application/draftFlow.ts';
import { infoRows } from '../src/application/detailFit.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const used = { draft: true, aiUse: 'UNSTATED', opened: ['a'], slug: 'b' };

describe('1 음수 margin 0', () => {
  it('첫 화면 스크립트가 rootMargin 음수 없이 스크롤 위치로 바를 접는다', () => {
    const h = src('src/pages/index.astro');
    expect(h).not.toMatch(/rootMargin/);
    expect(h).not.toMatch(/(?:margin|padding|gap)[a-z-]*\s*:\s*[^;}]*-\d/i);
    expect(h).toContain('getBoundingClientRect');
  });
});

describe('2 무료를 쓴 대회 이름', () => {
  it('이름을 알면 잠김 줄에 「<이름>」에 썼어요', () => {
    expect(freeNoticeFor({ ...used, usedName: '2027 오픈 공모전' })).toBe('무료 1개는 「2027 오픈 공모전」에 썼어요');
  });
  it('이름을 모르면 원래 줄', () => {
    expect(freeNoticeFor(used)).toBe('무료 1개는 다른 대회에 썼어요');
  });
  it('C 잠김 줄도 이름이 들어간다', () => {
    expect(prepLockLineFor('C', '2027 오픈 공모전')).toContain('「2027 오픈 공모전」에 썼어요');
    expect(prepLockLineFor('C')).toContain('다른 대회에 썼어요');
  });
  it('usedNameOf: 이 대회가 아닌 무료 쓴 대회 slug의 이름', () => {
    const pool = [{ slug: 'a', name: 'A 대회' }, { slug: 'b', name: 'B 대회' }];
    expect(usedNameOf(['a'], 'b', pool)).toBe('A 대회');
    expect(usedNameOf(['b'], 'b', pool)).toBeNull();
    expect(usedNameOf([], 'b', pool)).toBeNull();
    expect(usedNameOf(['z'], 'b', pool)).toBeNull();
  });
  it('맞는 대회 행 보조 줄 글자와 화면 연결', () => {
    expect(FREE_OPENED_ROW_LINE).toBe('무료로 열었어요');
    const p = src('src/components/StartPicks.astro');
    expect(p).toContain('FREE_OPENED_ROW_LINE');
    expect(p).toContain('usedName');
    expect(src('src/components/DetailFit.astro')).toContain('usedNameOf(');
    expect(src('src/components/StartFrame.astro')).toContain('usedNameOf(');
  });
});

describe('3 첫 화면 분류 행이 먼저', () => {
  it('분류별로 보기 첫 행은 대회 찾기가 아니다', () => {
    const h = src('src/pages/index.astro');
    const after = h.slice(h.indexOf('id="more-h"'));
    expect(after.indexOf('categories.map')).toBeGreaterThan(-1);
    expect(after.indexOf('categories.map')).toBeLessThan(after.indexOf('href="/find/"'));
  });
});

describe('4 준비 화면 끝 출구 한 꼴', () => {
  const f = src('src/components/StartFrame.astro');
  it('원문 보기 링크도 꺾쇠 ›와 같은 행 높이·구분선', () => {
    expect(f).toMatch(/\.orig::after \{[^}]*content: ' ›'/);
    expect(f).toMatch(/\.more-d \{[^}]*margin-top: 0/);
    expect(f).toMatch(/#body \.kit \.orig \{[^}]*min-height: 48px[^}]*border-top: 1px solid var\(--line\)/);
  });
});

describe('5 AI 금지 한 꼴', () => {
  it('배지는 상세와 같은 짧은 글자, 문장은 아래 보조 줄', () => {
    expect(AI_BAN_BADGE).toBe('AI 사용 금지');
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('id="title-forbid-sub"');
    expect(f).toContain('id="draft-line-sub"');
    expect(f).toContain('AI_BAN_BADGE');
  });
});

describe('6 내 정보 접힘 제목 꼴', () => {
  it('두 접힘 제목 색·굵기 같음', () => {
    const m = src('src/components/MeScreen.astro');
    const sum = m.split('\n').find((l) => /\.notice > summary \{/.test(l)) ?? '';
    expect(sum).toContain('font-size: 16px');
    expect(sum).toContain('font-weight: 700');
    expect(sum).toContain('color: var(--text)');
  });
});

describe('7 상세 저장·원문 한 꼴', () => {
  it('둘 다 글자 버튼(저장 아이콘 없음), 같은 글자 크기·굵기', () => {
    const d = src('src/components/DetailFit.astro');
    expect(d).not.toMatch(/\.save::before/);
    expect(d).toMatch(/\.fit-src \{[^}]*font-size: 14px; font-weight: 700/);
    expect(d).toMatch(/\.save \{[^}]*font-size: 14px; font-weight: 700/);
  });
});

describe('8 후기 틀 주 버튼은 켜 두고 안내', () => {
  it('disabled 없이 상을 안 골랐으면 안내 토스트', () => {
    const r = src('src/components/StartReview.astro');
    expect(r).not.toMatch(/id="copy" type="button" disabled/);
    expect(r).not.toContain("('copy').disabled");
    expect(r).toContain('받은 상을 골라 주세요');
  });
});

describe('9 빈 상태 면책은 행동 아래', () => {
  it('답 없는 빈 상태가 첫 화면을 채워 푸터 면책이 접힌 곳 아래', () => {
    const p = src('src/components/StartPicks.astro');
    expect(p).toMatch(/#no-answers, #empty \{[^}]*min-height: calc\(100dvh/);
  });
});

describe('10 상세 마감 행 「마감」 한 번', () => {
  it('값에서 마감을 뺀다', () => {
    const rows = infoRows({ deadlineText: '12월 8일(화)', ddayLabel: 'D-day', tags: [], prize: null });
    expect(rows[0]).toEqual({ label: '마감', value: '12월 8일(화) · D-day' });
    expect(src('src/pages/g/[slug].astro')).not.toContain('${deadlineText} 마감');
  });
});
