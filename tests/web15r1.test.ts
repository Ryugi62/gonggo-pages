import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { prepInfoTone } from '../src/application/picksNav.ts';
import { copyToast, toHaeyo } from '../src/application/draftFlow.ts';

// 웹 15회차 r1(85)·r2(81) 감점 — 원천 시험
const read = (p: string) => readFileSync(p, 'utf8');
const frame = read('src/components/StartFrame.astro');
const back = read('src/components/BackLine.astro');
const layout = read('src/layouts/Layout.astro');
const find = read('src/components/FindScreen.astro');
const review = read('src/components/StartReview.astro');
const picks = read('src/components/StartPicks.astro');

describe('1 B 준비 화면 대회 정보 줄은 한 번', () => {
  it('열린 B·C는 제목 줄이 아래 틀 쪽으로 옮겨 가므로 위쪽 #draft-info도 같이 숨긴다', () => {
    const branch = frame.slice(frame.indexOf("if (v.state !== 'A') {"));
    expect(branch.slice(0, 700)).toContain("show('draft-info', false)");
  });
});

describe('2 잠긴 A 화면 첫 화면에 잠긴 이유', () => {
  it('제목 아래 한 줄(draft-note)에 core 잠김 줄을 보인다', () => {
    expect(frame).toMatch(/aLockNote/);
    expect(frame).toMatch(/\$\('draft-note'\)\.textContent = aLockNote \? aLockNoteOf\(v\.lockLine/);
  });
});

describe('3 뒤로 가기는 고정 상단바 안 왼쪽', () => {
  it('BackLine은 화면 맨 위에 고정(상단바 높이 56) · 글자는 화면 읽기용 숨김', () => {
    expect(back).toMatch(/\.bl \{[^}]*position: fixed/);
    expect(back).toMatch(/\.bl \{[^}]*top: 0/);
    expect(back).toMatch(/\.bl \{[^}]*height: 56px/);
    expect(back).toContain('class="bl-t"');
  });
  it('뒤로 가기가 있는 화면은 로고를 오른쪽으로 비켜 겹치지 않는다', () => {
    expect(layout).toMatch(/body:has\(\.bl\) \.brand/);
  });
});

describe('4 글자', () => {
  it('질문 화면 title·description = 질문 3개·대회', () => {
    const s = read('src/pages/start/index.astro');
    expect(s).toContain('나한테 맞는 대회 3개 받기 — 질문 3개로 추천·초안까지');
    expect(s).not.toContain('조건 5개');
    expect(s).not.toContain('공고 3개');
  });
  it('찾기 결과 머리는 건수만 — 순서는 칩 한 곳', () => {
    expect(find).not.toContain('order-line');
  });
  it('초안 복사 알림은 고정 안내와 같은 말을 되풀이하지 않는다', () => {
    expect(copyToast('초안을 복사했어요', 'draft')).toBe('초안을 복사했어요');
    expect(copyToast('틀을 복사했어요.', 'frame')).toBe('틀을 복사했어요 · 이제 문서에 붙여 칸을 채워 보세요');
  });
  it('잠긴 초안 이름표 칸은 해요체로 맺는다(합니다 → 해요)', () => {
    expect(frame).toContain('toHaeyo(r.text)');
    expect(toHaeyo('공고 주제 문장과 내 내용 대응표를 활용합니다.')).toBe('공고 주제 문장과 내 내용 대응표를 활용해요.');
    expect(toHaeyo('근거가 필요합니다')).toBe('근거가 필요해요');
    expect(toHaeyo('이미 보여 줄 수 있어요.')).toBe('이미 보여 줄 수 있어요.');
  });
});

describe('5 후기 틀 꼴', () => {
  it('검색칸 초점은 다른 화면과 같은 파랑 · 채움은 찾기와 같은 회색', () => {
    expect(review).toMatch(/#pick \.find-search input:focus \{[^}]*outline: 2px solid var\(--brand\)/);
    expect(review).toMatch(/#pick \.find-search input \{[^}]*background: var\(--card\)/);
  });
  it('🏆은 제목 위 왼쪽(세로 쌓기)', () => {
    expect(review).toMatch(/#review \.f-titlerow \{[^}]*flex-direction: column/);
  });
  it('문장 끝 마침표를 같은 화면 다른 줄과 맞춘다', () => {
    expect(review).not.toContain('바로 골라요.');
  });
});

describe('6 나머지', () => {
  it('맞는 이유 한 줄은 글머리표 없이 본문', () => {
    expect(picks).not.toMatch(/\.why li::before/);
  });
  it('준비 화면 정보 줄 D-n 색: 0 이하 빨강 · 1~3 주황 · 그 밖 없음', () => {
    expect(prepInfoTone('2026-12-08', '2026-12-08')).toBe('soon');
    expect(prepInfoTone('2026-12-11', '2026-12-08')).toBe('warn');
    expect(prepInfoTone('2026-12-12', '2026-12-08')).toBeNull();
    expect(prepInfoTone(null, '2026-12-08')).toBeNull();
  });
  it('B 첫 화면: 원문 인용은 두 줄까지만 접어 둔다', () => {
    expect(frame).toMatch(/\.quote\.clamp \{[^}]*-webkit-line-clamp: 2/);
  });
});
