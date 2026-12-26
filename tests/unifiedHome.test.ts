// 세 문 통일 U2·U3b(SPEC-세문통일 2026-12-07) — 웹 첫 화면은 core 글자로 비우고, 맞는 대회는 카드 1장씩 넘긴다.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SCREEN_COPY, picksCta, EMPTY_STATE, HEADER_ICON, ERROR_LINE } from '@gonggokok/core';
import { sitePaths } from '../src/adapters/site/data.ts';
import { homeSrc } from './_homeSrc.ts';

const read = (p: string) => readFileSync(p, 'utf8');

describe('U1 웹이 core 새 글자 키를 본다(file: 의존)', () => {
  it('find.chipSort · ERROR_LINE이 웹에서 import된다', () => {
    expect(SCREEN_COPY.find.chipSort).toBe('순서');
    expect(ERROR_LINE).toContain('다시');
  });
});

describe('§64 탐색 첫 화면 · 머리줄 내 정보', () => {
  const home = homeSrc();
  it('제목과 검색 글자는 core에서 받고 머리줄은 내 정보로 연결한다',()=>{
    const find=read('src/components/FindScreen.astro');
    expect(find).toContain('HOME_SHELF_COPY.exploreTitle');
    expect(find).toContain('HOME_SHELF_COPY.search');
    expect(home).toContain("headerAction={{ href: '/me/', label: HEADER_ICON.label }}");
    expect(home).toContain('HOME_SHELF_COPY.quickTitle');
    expect(home).toContain('HOME_SHELF_COPY.continueTitle');
  });
  it('검색 목록 한 개와 바로가기 세 개 · 하단 고정 버튼으로 가리지 않는다',()=>{
    expect(home).not.toMatch(/bottomCta=|bottomLink=/);
    expect(home.match(/<FindScreen home/g)).toHaveLength(1);
    const nav=home.split('<nav class="home-quick"')[1].split('</nav>')[0];
    expect(nav.match(/href="[^"]+"/g)).toEqual(['href="/me/"','href="/week/"','href="/team/?board=1"','href="/soon/"']);   // 넷째 곧 열릴 공고(정한모양-곧열릴공고 12/27)
    expect(nav).toMatch(/aria-controls=\{home \? 'due-box'|aria-controls="due-box"/);
  });
  it('탐색 목록 아래 분류·태그·주별·포트폴리오 링크를 보존한다',()=>{
    const find=read('src/components/FindScreen.astro');
    const foot=find.slice(find.indexOf('<section class="find-more"'));
    expect(find.indexOf('id="list-wrap"')).toBeLessThan(find.indexOf('<section class="find-more"'));
    for(const key of ['categories.map','tags.map','/week/','/rolling/'])expect(foot).toContain(key);
    expect(home).toContain('/portfolio/');expect(home).not.toMatch(/toss/i);
    expect(home).not.toMatch(/<details|<ListingList|id="soon-h"/);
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
  it('고정 주 버튼 없이 PC 빠른 길과 목록이 서로 다른 열을 사용한다',()=>{
    const h=homeSrc();
    expect(h).not.toMatch(/bottomCta|position: fixed|<details/);
    expect(h).toContain('grid-template-columns: minmax(180px, 16fr) minmax(0, 46fr) minmax(0, 38fr)');
    expect(h).toContain('.home-side { position: sticky');
    expect(h).toContain('id="listing-preview"');
    expect(h).toContain('.home-main { min-width: 0; }');
    expect(h).toContain('body:has(.home-grid) .wrap { max-width: none;');
  });
});
