// 12/08 웹 23회차 r1(84·85·82) — 상세 저장·원문 버튼 둘 · 「누구나」 한 번 · 첫 화면 대회 찾기 길 하나 · B 펼침 목차→점검표 + 출구 끝 · 맞는 대회 끝 빈칸 · 후기 틀 지난 대회 색인 · 토스트 닫기 · 잔손질.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { pastIndexOf, decodePast, pastLine, awardCandidates } from '../src/application/awardFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const L = (slug: string, name: string, deadline: string | null, rolling = false) => ({ slug, name, deadline, rolling, category: '공모전', organizer: null });

describe('5 지난 대회 색인', () => {
  const today = '2026-12-08';
  const all = [L('a', 'A 대회', '2026-12-01'), L('b', 'B 대회', '2026-06-01'), L('c', 'C 대회', '2025-10-01'), L('d', 'D 열림', '2026-12-20'), L('e', 'E 상시', null, true), L('f', 'F 오늘', '2026-12-08')];
  it('마감이 지난 365일 안만, 최근 마감 순, 이름·slug·마감일만', () => {
    const p = pastIndexOf(all, today, 365);
    expect(p.map((r) => r[0])).toEqual(['a', 'b']);
    expect(p[0]).toEqual(['a', 'A 대회', '2026-12-01']);
  });
  it('같은 이름·같은 마감은 한 줄', () => {
    expect(pastIndexOf([L('a', 'A', '2026-12-01'), L('a2', 'A', '2026-12-01')], today, 365)).toHaveLength(1);
  });
  it('decodePast는 깨진 값을 걸러 낸다', () => {
    expect(decodePast([['a', 'A', '2026-12-01'], ['x'], 3, null])).toEqual([{ slug: 'a', name: 'A', deadline: '2026-12-01', category: '', organizer: null, past: true }]);
    expect(decodePast('x')).toEqual([]);
  });
  it('보조 줄: 올해는 「12월 1일 마감」, 지난해는 연도', () => {
    expect(pastLine('2026-12-01', '2026-12-08')).toBe('12월 1일 마감');
    expect(pastLine('2025-10-01', '2026-12-08')).toBe('2025년 10월 1일 마감');
  });
  it('검색하면 지난 대회가 앞(최근 마감 순), 그 뒤 열린 대회', () => {
    const pool = [L('o', '해커톤 열림', '2026-12-20')];
    const past = decodePast([['p1', '해커톤 옛', '2026-06-01'], ['p2', '해커톤 최근', '2026-12-01']]);
    const r = awardCandidates(pool, [], [], '해커톤', 30, past);
    expect(r.map((x) => x.slug)).toEqual(['p2', 'p1', 'o']);
  });
  it('검색어가 없으면 지난 대회를 섞지 않는다', () => {
    const past = decodePast([['p1', '옛', '2026-06-01']]);
    expect(awardCandidates([L('o', 'O', '2026-12-20')], ['o'], [], '', 30, past).map((x) => x.slug)).toEqual(['o']);
  });
  it('past.json 엔드포인트와 화면 연결', () => {
    expect(existsSync('src/pages/start/review/past.json.ts')).toBe(true);
    const r = src('src/components/StartReview.astro');
    expect(r).toContain('/start/review/past.json');
    expect(r).toContain('pastLine(');
  });
});

describe('6 상을 고르면 토스트 닫기', () => {
  it('chip 클릭이 토스트를 내린다', () => {
    const r = src('src/components/StartReview.astro');
    expect(r).toMatch(/function hideToast/);
    expect(r).toMatch(/c\.addEventListener\('click', \(\) => \{ hideToast\(\)/);
  });
});

describe('1 상세 저장·원문 버튼 둘', () => {
  const d = src('src/components/DetailFit.astro');
  it('같은 너비 회색 채움 버튼 2개, 높이 48, 표와 간격 24', () => {
    expect(d).toMatch(/\.fit-acts \{[^}]*display: flex[^}]*gap: 8px[^}]*margin: 24px 0 0/);
    expect(d).toMatch(/\.fit-acts > \* \{[^}]*flex: 1[^}]*min-height: 48px[^}]*background: var\(--card\)/);
    expect(d).not.toMatch(/\.fit-acts \{[^}]*justify-content: space-between/);
  });
  it('「누구나」 한 번 — 태그는 행 값 안 링크, 아래 칩 없음', () => {
    expect(d).toContain('tagLinks');
    const g = src('src/pages/g/[slug].astro');
    expect(g).toContain('tagLinks=');
    expect(g).not.toMatch(/<ul class="chips">\{l\.tags\.map/);
  });
});

describe('2 첫 화면 대회 찾기 길 하나', () => {
  it('분류 목록 안 /find/ 행이 없다(고정 바 링크 하나)', () => {
    const h = src('src/pages/index.astro');
    expect(h).not.toContain('href="/find/"');
    expect(h).not.toContain('마감 임박 공모전과 모든 분류를 한곳에서');
  });
});

describe('3 준비 B 펼침 순서·출구', () => {
  const f = src('src/components/StartFrame.astro');
  it('목차 → 점검표, 출구 묶음은 펼친 내용 뒤', () => {
    const at = (t: string) => f.indexOf(t);
    expect(at('id="outline"')).toBeLessThan(at('id="checks"'));
    expect(at('</details>')).toBeLessThan(at('id="orig"'));
    expect(at('id="orig"')).toBeLessThan(at('id="body-next"'));
    expect(f).toContain("getElementById('body-next')");
  });
});

describe('4 맞는 대회 끝 빈칸', () => {
  it('결과가 있으면 최소 높이 0', () => {
    const p = src('src/components/StartPicks.astro');
    expect(p).toMatch(/#picks:has\(#cards:not\(\[hidden\]\)\) \{ min-height: 0; \}/);
    expect(p).toMatch(/#picks \{[^}]*min-height: calc\(100dvh/);
  });
});

describe('7 잔손질', () => {
  it('찾기: 누른 행의 화면 위치를 적어 두고 돌아오면 같은 y에 맞춘다', () => {
    const f = src('src/components/FindScreen.astro');
    expect(f).toContain("ANCHOR_KEY = 'gk_find_anchor'");
    expect(f).toContain('alignAnchor()');
    expect(f).toContain('getBoundingClientRect().top');
  });
  it('내 정보 두 접힘 행 위아래 여백이 같다', () => {
    const m = src('src/components/MeScreen.astro');
    expect(m).toMatch(/details\.cancel > summary \{ min-height: 56px/);
    expect(m).toMatch(/\.notice > summary \{[^}]*min-height: 56px/);
    expect(m).toMatch(/\.notice \{ margin-top: 0;/);
  });
});
