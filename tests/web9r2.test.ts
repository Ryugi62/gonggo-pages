// 12/08 웹 9회차 r1(81점·막힘 0) — 초안 원고 블록·잠김 보조 줄·무료 안내 한 번·빈 상태 그래픽 뜻별.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DRAFT_COPY } from '@gonggokok/core';
import { freeNoticeFor } from '../src/application/draftFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const frame = () => src('src/components/StartFrame.astro');

describe('2 초안 원고는 안내 줄과 다른 블록', () => {
  it('원고 문장은 왼쪽 선이 있는 블록이고 「초안 원고」 라벨이 있다', () => {
    const s = frame();
    expect(s).toContain("'ms ms-sub'");
    expect(s).not.toMatch(/\.ms \{[^}]*border-left/);   // 17회차 r1: 인용 막대 반복 폐지(보조 글자로 위계)
    expect(s).not.toMatch(/ml\.textContent = DRAFT_BLOCK_LABEL/);   // 14회차 결정 E: 「예시 문장」은 항목 소제목 한 번만 — 블록 머리 라벨 0
  });
});

describe('3 잠김 화면 버튼 위 줄은 버튼의 결과', () => {
  it('구독 꼴 하단 바 보조 줄은 core draftLocked로 바꾼다(본인 경험 줄은 열린 초안 쪽만)', () => {
    const s = frame();
    expect(s).toContain('id="draft-nogw"');
    expect(s).toMatch(/draft-nogw'\)\.textContent = nogw \?\? ''/);   // 13회차: A 비움(맞는 대회 쪽 한 곳) · B 준비 틀 말 · C draftFailLocked — prepLockLineFor
  });
});

describe('4 무료 초안 안내는 한 번씩만', () => {
  it('다른 대회에 쓴 뒤 맞는 대회 버튼 아래에는 안내를 또 쓰지 않는다(잠김 이유는 준비 화면 한 곳)', () => {
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: ['b'], slug: 'a' })).toBe(DRAFT_COPY.draftLocked.split(' · ')[0]);   // 10회차 r1: 바뀐 이유를 버튼 아래에서 한 번 말한다
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: [], slug: 'a' })).toBe(DRAFT_COPY.draftFreeNotice);
  });
});

describe('5 빈 상태 그래픽은 뜻마다 다르다', () => {
  it('맞는 대회 답 없음·준비 답 없음은 📝, 준비 공고 없음은 🔍, 저장 없음은 📌', () => {
    const picks = src('src/components/StartPicks.astro');
    const noAns = picks.slice(picks.indexOf('id="no-answers"'));
    expect(noAns.slice(0, 260)).toContain('EMPTY_GRAPHIC.noAnswers');
    const f = frame();
    expect(f.slice(f.indexOf('id="no-answers"')).slice(0, 260)).toContain('EMPTY_GRAPHIC.noAnswers');
    expect(f.slice(f.indexOf('id="missing"')).slice(0, 260)).toContain('EMPTY_GRAPHIC.missing');
    const me = src('src/components/MeScreen.astro');
    expect(me.slice(me.indexOf('id="saved-empty"')).slice(0, 260)).toContain('EMPTY_GRAPHIC.noSaved');
    const g = src('src/application/emptyGraphics.ts');
    for (const c of ['1F4DD', '1F50D', '1F4CC', '1F3C6']) expect(g).toContain(c);
    expect(g).not.toContain('1F4EC');
  });
  it('후기 화면 고를 대회 없음은 그래픽 1개(제목 옆 그림은 숨기고 트로피 하나)', () => {
    const r = src('src/components/StartReview.astro');
    expect(r.slice(r.indexOf('id="pk-empty"')).slice(0, 260)).toContain('EMPTY_GRAPHIC.noAward');
    expect(r).toContain('pk-img');   // 11회차: 제목 줄은 남기고 작은 그림만 숨긴다
    expect(r).toMatch(/pk-img'\)\.hidden = none/);
  });
});
