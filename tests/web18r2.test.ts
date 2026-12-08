// 12/08 웹 18회차 r1(81점·막힘 1) — 후기 틀 대회 고르기 후보 0건 막힘·머리줄 꺾쇠만·준비 제목 이름 한 번·맞는 대회 끝 빈칸.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { awardCandidates, namedReviewFrame, NAMED_SLUG } from '../src/application/awardFlow.ts';
import { prepTitleShown } from '../src/application/picksNav.ts';

const src = (p: string) => readFileSync(p, 'utf8');

describe('1 후기 틀 후보는 풀 전체 — 지난 공고가 풀에 없어도 비지 않는다', () => {
  const pool = [
    { slug: 'a', name: '2026 가 해커톤', organizer: null, category: '공모전', deadline: '2026-12-20' },
    { slug: 'b', name: 'AI 아이디어 공모전', organizer: null, category: '공모전', deadline: '2027-01-11' },
    { slug: 'c', name: '다 대회', organizer: null, category: '공모전', deadline: null },
  ];
  it('today를 안 주고도 검색 결과가 >0, 연 대회·저장한 대회는 마감 전이어도 나온다', () => {
    expect(awardCandidates(pool, [], [], '2026').length).toBeGreaterThan(0);
    expect(awardCandidates(pool, [], [], 'ai').length).toBeGreaterThan(0);
    expect(awardCandidates(pool, ['a'], ['c'], '').map((l) => l.slug)).toEqual(['a', 'c']);
  });
  it('화면은 마감 지난 대회만 거르는 today 인자를 넘기지 않는다', () => {
    expect(src('src/components/StartReview.astro')).toMatch(/awardCandidates\(pool, opened, saved, q, \d+\)/);
  });
  it('0건이면 📭 그래픽·원인 한 줄·「적은 이름으로 후기 틀 만들기」 버튼', () => {
    const s = src('src/components/StartReview.astro');
    expect(s).toContain('src={EMPTY_STATE.emoji}');   // 찾기 0건과 같은 그래픽(없는 이모지 주소는 깨진 그림 — 실측)
    expect(s).toContain('목록에 없는 대회예요');
    expect(s).toContain('적은 이름으로 후기 틀 만들기');
    expect(s).not.toContain('다른 이름으로 찾아 보세요');
  });
  it('적은 이름만으로 틀을 만든다 — 이름 외 지어낸 대회 정보 0', () => {
    const f = namedReviewFrame('나만의 공모전', '2026-12-08');
    expect(f.title).toBe('나만의 공모전');
    expect(f.slug).toBe(NAMED_SLUG);
    expect(f.purpose.fromSource).toBe(false);
    expect(f.url).toBe('');
  });
});

describe('3 하위 화면 머리줄은 꺾쇠만(왼쪽) + 오른쪽 내 정보', () => {
  it('뒤로 꺾쇠가 있으면 로고·서비스 이름을 숨기고 nav는 오른쪽', () => {
    const l = src('src/layouts/Layout.astro');
    expect(l).toMatch(/body:has\(\.bl\) \.brand \{ display: none/);
    expect(l).toMatch(/body:has\(\.bl\) \.top nav \{ margin-left: auto/);
  });
});

describe('2 맞는 대회 끝 빈칸', () => {
  it('맞는 대회 화면은 main 최소 높이로 늘리지 않는다(목록 바로 밑에 고지)', () => {
    expect(src('src/layouts/Layout.astro')).toMatch(/body:has\(#picks\) main\.wrap \{ min-height: 0/);
  });
});

describe('4 준비 제목 이름은 한 번', () => {
  it('24자 이하면 전체 이름 줄 없음, 넘으면 낱말 경계에서 자르고 전체 이름 줄', () => {
    expect(prepTitleShown('짧은 이름 대회')).toEqual({ name: '짧은 이름 대회', full: null });
    const long = 'HAI! Hecto AI × Wallet Service Challenge 2026 본선';
    const p = prepTitleShown(long);
    expect(p.name.endsWith('…')).toBe(true);
    expect(p.name).not.toMatch(/Wa…$/);
    expect(p.name.length).toBeLessThanOrEqual(24);
    expect(p.full).not.toBeNull();
  });
});
