// 12/08 웹 10회차 r1(81점·막힘 0) — C 길 잠김 이유 한 말·무료 뒤 주 버튼 이유·목록 위치 복원·뒤로 한 꼴·picks 카드·준비 제목·상세 부제·해지 고지.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DRAFT_COPY, SUBSCRIPTION_BENEFITS } from '@gonggokok/core';
import { freeNoticeFor, DRAFT_LOCK_FRAME_LINE, subscribeTitle } from '../src/application/draftFlow.ts';
import { prepBackLabel, BACK_LABEL, prepTitleParts } from '../src/application/picksNav.ts';
import { reviewBackOf } from '../src/application/awardFlow.ts';
import { subtitleOf, ELIG_FALLBACK } from '../src/application/detailFit.ts';
import { restoreSteps } from '../src/application/findRestore.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const frame = () => src('src/components/StartFrame.astro');

describe('1 C(초안 없음)에서 잠김 이유는 준비 틀 말', () => {
  it('상수에 초안 낱말이 없고, 화면은 B·C(초안이 아닌 길)에서 이 상수와 초안 아닌 혜택 목록을 쓴다', () => {
    expect(DRAFT_LOCK_FRAME_LINE).toBe('구독하면 나머지 준비 틀 항목이 열려요');
    expect(DRAFT_LOCK_FRAME_LINE).not.toContain('초안');
    const s = frame();
    expect(s).toContain('prepLockLineFor');   // 13회차: B는 이 상수, C는 core draftFailLocked, A는 비움(prepLockLineFor)
    expect(s).toContain('SUBSCRIPTION_BENEFITS');
    expect(s).toContain('id="draft-benefits-frame"');
    expect(s).toMatch(/&k=f/);
    const d = src('src/components/StartSubscribeDecision.astro');
    expect(d).toContain("get('k') === 'f'");
    expect(subscribeTitle(false)).not.toContain('초안');
    expect(SUBSCRIPTION_BENEFITS[0]).not.toContain('초안');
  });
});

describe('2 무료를 쓴 뒤 주 버튼 아래 이유 한 줄', () => {
  it('다른 대회에 썼으면 draftLocked, 안 썼으면 예고, 이 대회에 쓴 것·금지·꺼짐은 없다', () => {
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: ['b'], slug: 'a' })).toBe(DRAFT_COPY.draftLocked.split(' · ')[0]);   // 16회차: 앞 반쪽만
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: [], slug: 'a' })).toBe(DRAFT_COPY.draftFreeNotice);
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: ['a'], slug: 'a' })).toBeNull();
    expect(freeNoticeFor({ draft: true, aiUse: 'FORBIDDEN', opened: ['b'], slug: 'a' })).toBeNull();
    expect(freeNoticeFor({ draft: false, aiUse: 'UNSTATED', opened: ['b'], slug: 'a' })).toBeNull();
  });
});

describe('3 목록 위치 복원은 떠난 자리 그대로', () => {
  it('높이가 모자라면 닿을 때까지 다시 맞추고, 사람이 움직였으면 멈춘다', () => {
    expect(restoreSteps(1200, 1200)).toEqual({ done: true, to: null });
    expect(restoreSteps(1200, 693)).toEqual({ done: false, to: 1200 });
    expect(restoreSteps(0, 0)).toEqual({ done: true, to: null });
    expect(restoreSteps(1200, 1190)).toEqual({ done: true, to: null });   // ±24 안
    const f = src('src/components/FindScreen.astro');
    expect(f).toContain('restoreSteps');
  });
});

describe('4 뒤로는 어느 화면이나 같은 꼴 「이전으로」', () => {
  it('글자 규칙 한 곳, 화면마다 BackLine, 옛 .topline·.back·아이콘 뒤로 0', () => {
    expect(BACK_LABEL).toBe('이전으로');
    expect(prepBackLabel('link', false)).toBe('이전으로');
    expect(prepBackLabel('link', true)).toBe('이전으로');
    expect(reviewBackOf('').label).toBe('이전으로');
    expect(reviewBackOf('a', 'pick').label).toBe('이전으로');
    expect(reviewBackOf('a').label).toBe('이전으로');
    for (const p of ['StartFrame', 'StartReview', 'StartSubscribeDecision', 'StartConditions', 'FindFilter']) {
      const s = src(`src/components/${p}.astro`);
      expect(s, p).toContain('<BackLine');
      expect(s, p).not.toContain('class="topline"');
      expect(s, p).not.toContain('class="back"');
    }
    expect(src('src/pages/c/[cat]/filter.astro')).toContain('<BackLine');
    expect(src('src/components/FindFilter.astro')).not.toContain('flt-back');
    const bl = src('src/components/BackLine.astro');
    expect(bl).toContain('BACK_LABEL');
    expect(bl).not.toMatch(/\.bl \{[^}]*border-bottom/);
  });
  it('질문 1/3에도 같은 뒤로(빈 자리 0)', () => {
    const s = src('src/components/StartConditions.astro');
    expect(s).not.toContain("$('back').hidden");
    expect(s).not.toContain('visibility: hidden');
  });
});

describe('5 맞는 대회 메인 카드는 흰 바탕 + Border', () => {
  it('회색 둥근 상자가 아니고, 높이를 줄여 다른 맞는 대회 두 행이 첫 화면에 든다', () => {
    const s = src('src/components/StartPicks.astro');
    const pick = s.match(/\.pick \{[^}]*\}/)![0];
    expect(pick).not.toContain('background: var(--card)');
    expect(pick).toContain('border: 1px solid var(--line)');
    const pad = Number(pick.match(/padding: (\d+)px/)![1]);
    expect(pad).toBeLessThanOrEqual(24);
    expect(s).not.toMatch(/\.pick \.t \{[^}]*margin: 32px/);
    expect(s).not.toMatch(/\.why \{[^}]*margin: 32px/);
  });
});

describe('6 준비 제목은 이름 줄과 상태 줄을 나눈다', () => {
  it('이름은 24자 상한(titleName), 상태 줄은 늘 보인다', () => {
    const p = prepTitleParts('2026년 서천 해양 블루바이오 산업 상시 모집 공모전에 참여해 주세요 안내', '{name} 초안이에요');
    expect(p.name.length).toBeLessThanOrEqual(24);
    expect(p.status).toBe('초안이에요');
    expect(prepTitleParts('짧은 대회', '{name} 준비 틀이에요')).toEqual({ name: '짧은 대회', status: '준비 틀이에요', full: null });
    const s = frame();
    expect(s).toContain('prepTitleParts');
    expect(s).toContain('id="draft-title-name"');
  });
});

describe('7 준비 A 그래픽 크기·초안 원고 라벨', () => {
  it('그래픽은 한 상수(다른 화면과 같은 크기), 「초안 원고」는 원고 블록 머리에만', () => {
    const s = frame();
    expect(s).toContain('HERO_PX');
    expect(s).not.toMatch(/class="f-hero"[^>]*width="40"/);
    expect(s).not.toMatch(/\.draft-note[^{]*\{[^}]*초안 원고/);
  });
});

describe('8 상세 부제·원문 확인 한 번', () => {
  it('제목과 겹치는 부제는 생략', () => {
    expect(subtitleOf('디지털집현전 황금열쇠를 찾아라', '[NIA] 디지털집현전 황금열쇠를 찾아라 이벤트')).toBeNull();
    expect(subtitleOf('A 공모전', 'A 공모전')).toBeNull();
    expect(subtitleOf('A 공모전', '완전히 다른 긴 원제목 안내')).toBe('완전히 다른 긴 원제목 안내');
    expect(src('src/pages/g/[slug].astro')).toContain('subtitleOf(');
  });
  it('자격을 모르는 칸은 감춘다(위 배지가 한 번 말한다)', () => {
    expect(ELIG_FALLBACK).toBe('원문에서 확인해 주세요');
    expect(src('src/pages/g/[slug].astro')).toContain('ELIG_FALLBACK');
  });
});

describe('9 해지 안내 밑 고지는 고지로 보인다', () => {
  it('NO_GHOSTWRITING 바이트 유지 + 위 구분선 + 라벨 「안내」', () => {
    const s = src('src/components/MeScreen.astro');
    expect(s).toContain('{NO_GHOSTWRITING}');
    expect(s).toMatch(/class="notice"[^>]*>.*id="no-ghost"/);
    expect(s).toContain('{GHOSTWRITING_CONTEXT}');   // 11회차: 라벨 「안내」 대신 core 해요체 맥락 한 줄
    expect(s).toMatch(/\.notice \{[^}]*border-top: 1px solid var\(--line\)/);
  });
});
