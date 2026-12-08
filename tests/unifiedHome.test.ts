// 세 문 통일 U2·U3b(SPEC-세문통일 2026-12-07) — 웹 첫 화면은 core 글자로 비우고, 맞는 대회는 카드 1장씩 넘긴다.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SCREEN_COPY, homeTitle, picksCta, EMPTY_STATE, HEADER_ICON, ERROR_LINE } from '@gonggokok/core';
import { sitePaths } from '../src/adapters/site/data.ts';

const read = (p: string) => readFileSync(p, 'utf8');

describe('U1 웹이 core 새 글자 키를 본다(file: 의존)', () => {
  it('find.chipSort · ERROR_LINE이 웹에서 import된다', () => {
    expect(SCREEN_COPY.find.chipSort).toBe('순서');
    expect(ERROR_LINE).toContain('다시');
  });
});

describe('U2 첫 화면 = 제목 + 주 버튼 + 글자 링크 + 머리줄 「내 정보」', () => {
  const home = read('src/pages/index.astro');
  it('글자는 core에서 import — 문 코드에 손으로 쓰지 않는다(확인 숫자 ①)', () => {
    expect(home).toContain('homeTitle(');
    expect(home).toContain('SCREEN_COPY.home');
    expect(home).toContain('HEADER_ICON');
    for (const s of [SCREEN_COPY.home.cta!, SCREEN_COPY.home.link!, homeTitle().split('\n')[0], HEADER_ICON.label]) expect(home, s).not.toContain(s);
  });
  it('하단 고정 주 버튼 → /start/, 글자 링크 → /find/', () => {
    expect(home).toMatch(/bottomCta=\{\{ href: '\/start\/'/);
    expect(home).toMatch(/bottomLink=\{\{ href: '\/find\/'/);
  });
  it('옛 목록·분류·태그·주별·포트폴리오·토스 링크는 첫 화면 높이 밖의 허브 구역(접힘 아님)에 있고, 팀원 찾기는 팀 대회 상세로 옮겼다', () => {
    expect(home).not.toContain('id="soon-h"');
    expect(home).not.toContain('<ListingList');
    expect(home).toContain('class="home-more"');
    expect(home).not.toContain('<details');
    for (const k of ['categories', 'tags', '/week/', '/portfolio/']) expect(home, k).toContain(k);
    expect(home).not.toContain('/team/');
  });
  it('/find/가 있고 옛 목록(마감 임박)을 보인다 · 사이트맵에 들어 있다', () => {
    expect(existsSync('src/pages/find/index.astro')).toBe(true);
    const find = read('src/components/FindScreen.astro');   // U5: 본체는 FindScreen(검색칸·칩·목록, 기본 순서 = 마감 임박)
    expect(find).toContain('id="list-wrap"');
    expect(find).toContain('SCREEN_COPY.find');
    expect(sitePaths()).toContain('/find/');
  });
  it('머리줄 「내 정보」가 가는 /me/가 있다(막다른 링크 0)', () => {
    expect(existsSync('src/pages/me/index.astro')).toBe(true);
    expect(HEADER_ICON.to).toBe('me');
  });
});

describe('U3b 맞는 대회 = 카드 1장 + 옆으로 넘김 + 주 버튼 하나', () => {
  const s = read('src/components/StartPicks.astro');
  it('카드 1장 + 아래 「다른 맞는 대회」 행(8회차: 가로 넘김·점 뺌)', () => {
    expect(s).not.toMatch(/scroll-snap-type/);
    expect(s).not.toContain('id="dots"');
    expect(s).toContain('id="more-picks"');
  });
  it('하단 고정 주 버튼은 core picksCta() 하나', () => {
    expect(s).toContain('ctaFor(');   // 12/08: 공고 하나에 붙는 주 버튼은 core ctaFor(picksCta의 AI 금지 대응)
    expect(s).not.toContain(picksCta());
    expect(s).toContain('id="pick-cta"');
  });
  it('무료 확인 시트 없음 — 누름을 늘리지 않는다', () => {
    expect(s).not.toContain('free-sheet');
    expect(s).not.toContain('askFree');
  });
  it('답이 없어도 /start/로 되돌려 보내지 않는다(뒤로 가기 고리) — 빈 꼴 EMPTY_STATE', () => {
    expect(s).not.toContain("location.replace('/start/')");
    expect(s).toContain('EMPTY_STATE');
    expect(s).toContain('ERROR_LINE');
    expect(s).toContain(EMPTY_STATE.cta.length ? 'EMPTY_STATE.cta' : 'x');
  });
});

describe('walk 12/07 — 앞에 슬래시가 겹친 주소(//start/)로 들어와도 질문 기록이 깨지지 않는다', () => {
  it('질문 화면은 pathname 앞 슬래시를 하나로 줄여 pushState 한다', () => {
    expect(read('src/components/StartConditions.astro')).toMatch(/location\.pathname\.replace\(\/\^\\\/\{2,\}\/, '\/'\)/);
  });
  it('주 버튼이 허브 행을 덮어 못 누르지 않는다 — 허브 구역이 화면에 들어오면 하단 고정 바를 접는다(스크롤 위치 셈 — 22회차 r1: 음수 margin 0)', () => {
    const h = read('src/pages/index.astro');
    expect(h).toContain('getBoundingClientRect');
    expect(h).toMatch(/b\.hidden=r\.top<innerHeight-300&&r\.bottom>0/);
    expect(h).not.toContain('<details');
  });
});
