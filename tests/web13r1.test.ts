// 12/08 웹 13회차 r1 — 어플 9회차 r1에서 나온 세 문 공통 결정 6개(core 83d553a·72c0b0e): 돌아온 사용자 첫 화면 누를 것 ≤3 · 잠긴 C 글자 · 무료 안내 한 곳 · 첫 화면 보조 줄 · 텍스트 버튼(밑줄 0) · 내 정보 해지 꺾쇠 행.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { SCREEN_COPY, DRAFT_COPY, ME_CANCEL_NOTE } from '@gonggokok/core';
import { returningShortcut, RETURN_CTA, RETURN_FIX_LINK, RETURN_FIX_HREF } from '../src/application/returning.ts';
import { draftView, prepLockLineFor, DRAFT_LOCK_FRAME_LINE, DRAFT_LOCK_LINE } from '../src/application/draftFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const ANS = JSON.stringify({ situation: 'student', interest: 'it', goal: 'prize' });

describe('1 돌아온 사용자 첫 화면 누를 것 ≤3 — 「답 고치기」는 맞는 대회 화면으로', () => {
  it('주 버튼 글자는 core home.returnCta, 지름길에는 글자 링크가 없다', () => {
    expect(returningShortcut(ANS)).toEqual({ cta: SCREEN_COPY.home.returnCta, href: '/start/picks/' });
    expect(RETURN_CTA).toBe(SCREEN_COPY.home.returnCta);
    expect(returningShortcut(null)).toBeNull();
  });
  it('「답 고치기」 글자는 core picks.redo, 도착지는 질문 1', () => {
    expect(RETURN_FIX_LINK).toBe(SCREEN_COPY.picks.redo);
    expect(RETURN_FIX_HREF).toBe('/start/?q=1');
    const r = src('src/application/returning.ts');
    expect(r).not.toContain("'내 맞는 대회 보기'");
    expect(r).not.toContain("'답 고치기'");
  });
  it('첫 화면 스크립트는 글자 링크를 건드리지 않고, 맞는 대회 화면 제목 아래에 텍스트 버튼이 있다', () => {
    const idx = src('src/pages/index.astro');
    expect(idx).not.toContain('s.link');
    expect(idx).not.toContain('.cta-link');
    const p = src('src/components/StartPicks.astro');
    expect(p).toMatch(/id="redo"[^>]*href="\/start\/\?q=1"|href="\/start\/\?q=1"[^>]*id="redo"/);
    expect(p).toContain('PICKS.redo');
    expect(p).toMatch(/hasAnswers/);
    expect(p).toMatch(/const showNoAnswers = \(\) => \{ \$\('redo'\)\.hidden = true;/);   // 답 없이 들어온 빈 꼴에선 「답 고치기」 없음(주 버튼이 질문으로)
  });
});

describe('2 잠긴 C — 잠김 줄 draftFailLocked, A 잠김은 draftLocked 그대로', () => {
  const C = { ready: true, name: '대회', allowed: true, free: false, result: { kind: 'fallback', reason: 'x' } as const, lockedFrame: ['점검 항목'] };
  it('C 잠긴 화면 lockLine = core draftFailLocked', () => {
    expect(draftView(C)!.lockLine).toBe(DRAFT_COPY.draftFailLocked);
    expect(draftView(C)!.lockLine).not.toBe(DRAFT_COPY.draftLocked);
  });
  it('A 잠김은 draftLocked 그대로', () => {
    expect(DRAFT_LOCK_LINE).toBe(DRAFT_COPY.draftLocked);
  });
  it('준비 화면 버튼 위 줄: A=없음(맞는 대회 쪽 한 곳) · B=준비 틀 줄 · C=draftFailLocked', () => {
    expect(prepLockLineFor('A')).toBeNull();
    expect(prepLockLineFor('B')).toBe(DRAFT_LOCK_FRAME_LINE);
    expect(prepLockLineFor('C')).toBe(DRAFT_COPY.draftFailLocked);
  });
  it('C·B의 구독 결정은 준비 틀 혜택(k=f) 쪽', () => {
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('prepLockLineFor(v.state, extra.usedName)');
    expect(f).toMatch(/const frameOnly = v\.state !== 'A'/);
    expect(f).toMatch(/frameOnly \? '&k=f' : ''/);
  });
});

describe('3 무료 안내 같은 문장은 맞는 대회 한 곳만', () => {
  it('준비 화면 잠김 줄 자리에서 A는 비운다(숨김)', () => {
    const f = src('src/components/StartFrame.astro');
    expect(f).toMatch(/const nogw = prepLockLineFor\(v\.state, extra\.usedName\)/);
    expect(f).toMatch(/\$\('draft-nogw'\)\.hidden = !nogw/);
  });
});

describe('4 첫 화면 제목 아래 보조 한 줄 home.sub', () => {
  it('검색창 제목 아래에 core 검색 안내를 표시하고 레이블도 같다',()=>{
    const s=src('src/components/FindScreen.astro');
    expect(s).toContain('placeholder={home ? HOME_SHELF_COPY.search : FIND.search}');
    expect(s).toContain('aria-label={home ? HOME_SHELF_COPY.search : FIND.search}');
    expect(s.indexOf('HOME_SHELF_COPY.exploreTitle')).toBeLessThan(s.indexOf('id="q"'));
  });
});

describe('5 보조 글자 링크는 토스 텍스트 버튼 — 밑줄 0', () => {
  const dirs = ['src/layouts', 'src/components'];
  it('Layout·컴포넌트에 underline 0, 푸터 링크는 밑줄 없음', () => {
    for (const d of dirs) for (const f of readdirSync(d)) expect(src(`${d}/${f}`), `${d}/${f}`).not.toMatch(/text-decoration:\s*underline/);
    expect(src('src/layouts/Layout.astro')).toMatch(/\.foot a \{[^}]*text-decoration: none/);
  });
});

describe('6 내 정보 — 해지 방법 꺾쇠 행, 회색 여러 줄 본문 0', () => {
  const me = src('src/components/MeScreen.astro');
  it('행 이름은 core cancelRow, 펼침 글은 core ME_CANCEL_NOTE(회색 sub 아님)', () => {
    expect(me).toContain('{ME.cancelRow}');
    expect(me).toContain('{ME_CANCEL_NOTE}');
    expect(ME_CANCEL_NOTE).toContain('해지');
    expect(me).not.toMatch(/<p class="sub">\{ME_CANCEL_NOTE\}/);
    expect(me).toMatch(/details\.cancel p \{[^}]*color: var\(--text\)/);
  });
  it('꺾쇠 표시는 행 오른쪽, 펼치면 돌아간다', () => {
    expect(me).toMatch(/details\.cancel > summary::after/);
    expect(me).toMatch(/details\.cancel\[open\] > summary::after/);
  });
});
