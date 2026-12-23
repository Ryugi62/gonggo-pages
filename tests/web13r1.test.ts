// 12/08 웹 13회차 r1 — 어플 9회차 r1에서 나온 세 문 공통 결정 6개(core 83d553a·72c0b0e): 돌아온 사용자 첫 화면 누를 것 ≤3 · 잠긴 C 글자 · 무료 안내 한 곳 · 첫 화면 보조 줄 · 텍스트 버튼(밑줄 0) · 내 정보 해지 꺾쇠 행.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { SCREEN_COPY } from '@gonggokok/core';
import { returningShortcut, RETURN_CTA, RETURN_FIX_LINK, RETURN_FIX_HREF } from '../src/application/returning.ts';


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

