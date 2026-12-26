// §55 의도 설계 판(SPEC 볼트 projects/공고콕-앱인토스-2026/SPEC-의도설계-2026-12-04): 같은 뜻 = 같은 값·같은 말, 첫 사용 과제 T1·T2.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cssVariables } from '@gonggokok/core';
import { badgeClassOfDday } from '../src/domain/freshness.ts';
import { homeSrc } from './_homeSrc.ts';

const read = (p: string) => readFileSync(p, 'utf8');
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });


describe('§55 T1 첫 사용 과제 — 홈 → 추천 → 틀 = 이동 3', () => {
  const home = homeSrc();
  const find = read('src/components/FindScreen.astro');
  it('홈에서 조건 입력 없이 바로 탐색하고 추천 질문은 선택해서 연다',()=>{
    expect(home.match(/<FindScreen home \/>/g)).toHaveLength(1);
    expect(home).not.toContain('bottomCta=');
    expect(find).toContain('id="q"');
    expect(find).toContain('id="list-wrap"');
  });
  it('같은 행동 두 번 금지 — 홈 본문에 /start/ 행이 CTA와 겹치지 않는다 · 가격 암시(커피 한 잔) 0', () => {
    expect(home).not.toContain('<a class="row" href="/start/">');
    expect(home).not.toContain('커피 한 잔');
  });
  it('마감 임박 목록은 찾기 목록의 기본 순서로 이어진다(U5: 칩·순서 토글이 옛 「모두 보기」 행을 대신한다)', () => { expect(find).toContain('FIND_SORT_LINE'); expect(find).toContain('id="list-wrap"'); });
});

describe('§55 G4 색 토큰 한 곳 — core cssVariables', () => {
  const layout = read('src/layouts/Layout.astro');
  it('Layout :root 변수는 core cssVariables 출력(손으로 쓴 --text: # 정의 0)', () => {
    expect(layout).toContain("cssVariables('light')");
    expect(layout).toContain("cssVariables('dark')");
    expect(layout).not.toMatch(/--text:\s*#/);
    expect(cssVariables('light')).toContain('--on-brand:#ffffff;');
  });
  it('옛 이름(--blue·--card-hover·--ok-fg 등) 0 — 같은 뜻 두 이름 금지', () => {
    const files = [...walk('src'), ...walk('public').filter((f) => f.endsWith('.css'))].filter((f) => /\.(astro|ts|css)$/.test(f));
    const bad = files.filter((f) => /var\(--(blue|blue-weak|blue-text|card-hover|ok-fg|no-fg|warn-fg)\)/.test(read(f)));
    expect(bad).toEqual([]);
  });
  it('화면 소스의 hex 0(허용: theme-color 메타·HTML 엔티티 주석)', () => {
    const bad: string[] = [];
    for (const f of walk('src').filter((x) => /\.(astro|ts)$/.test(x))) {
      read(f).split('\n').forEach((line, i) => {
        if (/theme-color|&#0/.test(line)) return;
        if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/.test(line.replace(/https?:\/\/\S+/g, '').replace(/(href|id)=["'{`][^"'}`]*/g, '').replace(/#[a-z][\w-]*/g, ''))) bad.push(`${f}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
});

describe('§55 G9 D-day 색 한 규칙 — 목록·상세·추천이 같은 경계', () => {
  it('D-day 빨강(soon) · D-1~3 주황(warn) · 그 뒤 회색 — core ddayToneOfDays(앱 AC-549 정본, 4회차)', () => {
    expect(badgeClassOfDday('D-day')).toBe('soon');
    expect(badgeClassOfDday('D-1')).toBe('warn');
    expect(badgeClassOfDday('D-3')).toBe('warn');
    expect(badgeClassOfDday('D-4')).toBe('');
    expect(badgeClassOfDday('D-8')).toBe('');
    expect(badgeClassOfDday('상시')).toBe('');
  });
  it('추천 카드가 같은 함수를 쓴다(자체 정규식 0)', () => {
    const s = read('src/components/StartPicks.astro');
    expect(s).toContain('badgeClassOfDday(');
    expect(s).not.toMatch(/\/\^D-\(day\|\[0-7\]\)\$\//);
  });
});

describe('§55 2회차 — 검수 1회차(68·65·77) 공통 지적', () => {
  it('틀 복사 버튼 한 쌍 — 앱과 같은 글자·같은 순서(왼쪽 보조 AI 점검, 오른쪽 주 틀 복사, r3)', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toContain('FRAME_COPY_LABEL.secondary');
    expect(s).toContain('FRAME_COPY_LABEL.primary');
    expect(s.indexOf('FRAME_COPY_LABEL.secondary')).toBeLessThan(s.indexOf('FRAME_COPY_LABEL.primary'));
    expect(s).not.toContain('AI용으로 복사하기');
  });
  it('홈 첫 화면은 마감 임박 목록이 먼저 — 다른 길(문과 빠른 조건·팀원)은 목록 뒤(r1·r2: 같은 과업 두 입구)', () => {
    const home = read('src/components/FindScreen.astro');   // U2: 옛 첫 화면 목록은 /find/로 옮겼고 U5가 검색·칩을 얹었다
    expect(home.indexOf('id="list-wrap"')).toBeLessThan(home.indexOf('find-more'));
    expect(home).not.toContain('start-door');
  });
});






describe('§55 5회차 — 검수 4회차 r1·r3', () => {
  it('세 문 통일 U3: 질문 3개 모두 고르면 바로 다음(5회차의 두 질문만 → 전부)', () => {
    const s = read('src/components/StartConditions.astro');
    expect(s).toMatch(/setTimeout\(advance, AUTO_ADVANCE_MS, step\)/);
  });
});

describe('§55 6회차 — 검수 5회차 r1·r2·r3', () => {
  it('세 문 통일 U3: 질문 화면에 꺼진 「다음」·안내 줄 없음(고르면 바로 넘어감)', () => {
    const s = read('src/components/StartConditions.astro');
    expect(s).not.toContain('id="next"');
    expect(s).not.toContain('id="auto-hint"');
  });
  it('홈 입구와 빠른 길은 core 공통 문안 · 추천 카드 「잠긴」 말 0', () => {
    expect(read('src/components/FindScreen.astro')).toContain('HOME_SHELF_COPY.exploreTitle');
    expect(homeSrc()).toContain('HOME_SHELF_COPY.savedLink');
    expect(read('src/components/StartPicks.astro')).not.toContain("'잠긴 틀 보기'");
  });
});

