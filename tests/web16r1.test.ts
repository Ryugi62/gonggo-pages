import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

import { prepTitleShown, TITLE_NAME_LIMIT } from '../src/application/picksNav.ts';
import { toHaeyo } from '../src/application/draftFlow.ts';

// 웹 16회차 r1(81, 막힘 0) 감점 — 원천 시험
const read = (p: string) => readFileSync(p, 'utf8');
const detail = read('src/pages/g/[slug].astro');
const fit = read('src/components/DetailFit.astro');
const frame = read('src/components/StartFrame.astro');
const picks = read('src/components/StartPicks.astro');

describe('1 상세 배지', () => {
  it('AI 금지 배지는 제목 아래·판정 위에 작은 배지(.ai-badge)로, 저장 줄 아래에 따로 두지 않는다', () => {
    const iAi = detail.indexOf('ai-badge');
    const iFit = detail.indexOf('<DetailFit');
    expect(iAi).toBeGreaterThan(0);
    expect(iAi).toBeLessThan(iFit);
    expect(detail).not.toContain('style="margin-top:16px">{AI_LABEL.FORBIDDEN}');
  });
  it('「원문에서 한 번 더 확인해 주세요」는 보조 글자 줄(배경 없음)', () => {
    expect(fit).toMatch(/\.fit-badge\.unk \{[^}]*background: none/);
  });
  it('작은 배지는 높이 24 안팎(글자 13)', () => {
    expect(fit + read('src/layouts/Layout.astro')).toMatch(/\.ai-badge \{[^}]*font-size: 13px/);
  });
  it('자격 줄을 다시 넣는다(모르면 안내 값)', () => {
    expect(detail).not.toContain('r.value !== ELIG_FALLBACK');
    expect(detail).toContain('infoShown = rows');
  });
});

describe('2 준비 화면 제목', () => {
  it('이름은 제목 한 곳에 전체로, 전체 이름 보조 줄은 없다(20회차 r1)', () => {
    expect(TITLE_NAME_LIMIT).toBe(18);
    const long = 'HAI! Hecto AI × Wallet Service Challenge 2026 본선';
    const p = prepTitleShown(long);
    expect(p.name).toBe(long);
    expect(p.full).toBeNull();
    expect(prepTitleShown('짧은 이름 대회')).toEqual({ name: '짧은 이름 대회', full: null });
  });
  it('화면은 prepTitleShown을 쓰고 이름·상태 줄이 이어 흐른다', () => {
    expect(frame).toContain('prepTitleShown');
    expect(frame).toMatch(/\.f-tn \{ display: inline/);
    expect(frame).toMatch(/\.f-ts \{ display: inline/);
  });
});



describe('6 남은 줄', () => {
  it('하위 화면 로고는 눌리지 않는다 · 공식 아님 칩은 인용 없을 때 숨김 · 틀 바 문구 · 색 없는 D-n 정렬', () => {
    expect(read('src/layouts/Layout.astro')).toContain("document.querySelector('a.brand');if(a&&document.querySelector('.bl'))");
    expect(frame).toContain('sb.hidden = !hasQ');
    expect(frame).toContain('FRAME_BAR_NOTE');
    expect(picks).not.toContain('.head .bd:not(.soon):not(.warn)');   // 17회차 r1: 찾기 목록과 같은 알약 한 꼴로 통일 — 옛 패딩 0 글자 꼴 폐지
  });
});

describe('7 제목 줄 머리 정렬', () => {
  it('이름 뒤 공백은 ::after(마진 아님) · 초안 블록 위 여백 8', () => {
    expect(frame).toContain(".f-tn::after { content: ' '");
    expect(frame).not.toMatch(/\.f-ts \{[^}]*margin-left/);
    expect(frame).toMatch(/\.draft-text \{ padding-bottom: 16px; margin-top: 8px/);
  });
});

describe('5 해요체는 core 한 곳', () => {
  it('core toHaeyo — 받침 따라 이에요/예요', () => {
    expect(toHaeyo('이것은 상금입니다')).toBe('이것은 상금이에요');
    expect(toHaeyo('이것은 문서입니다.')).toBe('이것은 문서예요.');
    expect(read('src/application/draftFlow.ts')).not.toContain("replace(/입니다");
  });
});
