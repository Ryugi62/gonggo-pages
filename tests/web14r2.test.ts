import { TO_TOP_SCRIPT } from '../src/application/doorScript.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { prepInfoLine } from '../src/application/picksNav.ts';
import { DRAFT_BENEFITS_HEADING } from '../src/application/draftFlow.ts';

// 웹 14회차 r1 감점 + 세 문 공통 결정 A~E(12/08 09:25) — 원천 시험
const read = (p: string) => readFileSync(p, 'utf8');
const layout = read('src/layouts/Layout.astro');
const frame = read('src/components/StartFrame.astro');
const find = read('src/components/FindScreen.astro');
const picks = read('src/components/StartPicks.astro');

describe('A 맨 위로는 4화면 넘는 목록(찾기·저장 목록)에만', () => {
  it('Layout은 toTop 속성이 있을 때만 버튼을 그린다', () => {
    expect(layout).toMatch(/toTop\??: boolean/);
    expect(layout).toMatch(/\{toTop && <button[^>]*class="to-top"/);
  });
  it('탐색 홈·찾기·내 정보(저장 목록)만 toTop을 켜고 준비·상세·맞는 대회·구독·후기는 안 켠다', () => {
    expect(read('src/pages/index.astro')).toMatch(/<Layout[^>]*\btoTop\b/);
    expect(read('src/pages/find/index.astro')).toMatch(/<Layout[^>]*\btoTop\b/);
    expect(read('src/pages/me/index.astro')).toMatch(/<Layout[^>]*\btoTop\b/);
    expect(read('src/pages/g/[slug].astro')).toContain('toTop={body.lead.length > 0}'); // §66 내용이 실려 길어진 열린 상세만
    for (const p of ['src/pages/start/frame/index.astro', 'src/pages/start/picks/index.astro', 'src/pages/start/review/index.astro', 'src/pages/start/subscribe/index.astro']) {
      expect(read(p), p).not.toMatch(/<Layout[^>]*\btoTop\b/);
    }
  });
  it('버튼은 보이는 하단 주 버튼의 실제 높이 위로 띄운다', () => {
    expect(TO_TOP_SCRIPT).toContain("bar.offsetHeight+16");
  });
});

describe('B 준비 머리 = 제목 → 대회 정보 한 줄(누르면 상세) → 본문', () => {
  it('prepInfoLine: D-day · 마감 · 자격 요약 한 줄', () => {
    expect(prepInfoLine({ deadline: '2026-12-20', tags: ['대학생', '청년'] }, '2026-12-15')).toBe('D-5 · 12월 20일(일) 마감 · 대학생 · 청년');
    expect(prepInfoLine({ deadline: null, tags: [] }, '2026-12-15')).toBe('상시 모집');
  });
  it('준비 화면은 대회 정보 줄(상세 링크)을 제목 바로 아래 두고 옛 배지 줄(.badge-line)을 본문 앞에 두지 않는다', () => {
    expect((frame.match(/class="prep-info"/g) ?? []).length).toBe(2);   // A·맛보기(#draft)와 B·C 틀(#body)
    expect(frame).not.toContain('class="badge-line"');
  });
  it('제목은 이름 전체 한 번 — 잘린 이름 + 전체 이름 보조 줄의 중복 없음', () => {
    expect(frame).not.toContain('tp.full');
  });
});

describe('D AI 배지는 한 꼴 · E 예시 문장 한 번', () => {
  it('B 금지 줄은 상세의 AI 배지와 같은 .badge.no 꼴', () => {
    expect(frame).toMatch(/class="forbid-line title-forbid"/);   // 27회차 r1(web30b): 배지 걷고 core 문장 한 줄
    expect(frame).toMatch(/class="forbid-line draft-line"/);
  });
  it('블록 머리에 「예시 문장」(DRAFT_BLOCK_LABEL)을 그리지 않는다 — 항목 소제목 한 번만', () => {
    expect(frame).not.toMatch(/class="ms-label"[^>]*>\{DRAFT_BLOCK_LABEL\}/);
    expect(frame).not.toMatch(/ml\.textContent = DRAFT_BLOCK_LABEL/);
  });
});

describe('나머지 감점', () => {
  it('첫 화면 그래픽은 제목 바로 아래 — margin:auto로 중간에 띄우지 않는다', () => {
    const idx = read('src/pages/index.astro');
    expect(idx).not.toMatch(/\.home-art \{[^}]*margin: auto/);
  });
  it('잠긴 화면 혜택 목록 앞에 머리말 1줄', () => {
    expect(frame).toContain('draft-benefits-h');
    expect(DRAFT_BENEFITS_HEADING).toBe('구독하면 열려요');
    expect(frame).toContain('{DRAFT_BENEFITS_HEADING}');
  });
  it('찾기 칩 줄은 순서 칩을 빼 한 줄 — 순서 칩은 결과 수 줄 오른쪽', () => {
    const chips = find.slice(find.indexOf('<div class="find-chips"'), find.indexOf('</div>', find.indexOf('<div class="find-chips"')));
    expect(chips).not.toContain('id="sort"');
    expect(find).toMatch(/find-meta[\s\S]*id="sort"/);
    expect(find).toMatch(/\.find-chips \{[^}]*flex-wrap: nowrap/);
  });
  it('맞는 대회: 준비에서 뒤로 오면 보던 스크롤 위치로(저장 → 되돌림)', () => {
    expect(picks).toContain('gk_picks_y');
    expect(picks).toMatch(/scrollTo\(0,\s*y\)|scrollTo\(\{ top: y/);
  });
});
