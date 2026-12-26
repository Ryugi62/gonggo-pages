// §64 첫 화면 = 전체 공고 탐색기(12/16 사용자 정정 「추천 몇 건+AI 슬롯처럼 느껴지면 실패」).
// 홈에서 아무 설정 없이 전체 공고를 훑고 → 검색·분류·마감·정렬로 좁히고 → 더 보고 → 대상·혜택·주최·기한을 비교 → 상세·원문·저장 → 뒤로 와도 위치·조건 유지 → 재방문 저장 목록.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { HOME_SHELF_COPY } from '@gonggokok/core';
import { doorScript } from '../src/application/doorScript.ts';
import { continueInputOf, continueHrefOf, shelfDetailUrl, savedOpenCount, HOME_SHELF_FETCH_MAX, attachTargets, targetsOf } from '../src/application/homeShelf.ts';
import { homeSrc } from './_homeSrc.ts';

const read = (p: string) => readFileSync(p, 'utf8');

describe('저장소 → 이어서 하기 입력(브라우저 안에서만, 망가진 값은 빈 값)', () => {
  it('준비하던 대회 = gk_usage.framesOpened의 마지막, 저장한 대회 = gk_saved', () => {
    expect(continueInputOf('["a","b"]', JSON.stringify({ month: '2026-12', framesOpened: ['x', 'y'] }))).toEqual({ frameSlug: 'y', savedSlugs: ['a', 'b'] });
  });
  it('값이 없거나 깨졌으면 빈 입력 — 화면은 첫 방문과 같다', () => {
    expect(continueInputOf(null, null)).toEqual({ frameSlug: null, savedSlugs: [] });
    expect(continueInputOf('{bad', '[1,2]')).toEqual({ frameSlug: null, savedSlugs: [] });
  });
  it('slug 꼴이 아닌 값(경로·따옴표)은 버린다 — 주소에 그대로 넣지 않는다', () => {
    expect(continueInputOf('["../x","ok-1"]', JSON.stringify({ framesOpened: ['a/b'] }))).toEqual({ frameSlug: null, savedSlugs: ['ok-1'] });
  });
  it(`가져올 상세 수는 최대 ${HOME_SHELF_FETCH_MAX}개`, () => {
    expect(continueInputOf(JSON.stringify(Array.from({ length: 30 }, (_, i) => `s${i}`)), null).savedSlugs.length).toBe(HOME_SHELF_FETCH_MAX);
  });
});

describe('이어서 하기 행이 가는 곳 · 건수', () => {
  it('준비하던 대회 → 그 대회 준비 틀, 저장한 대회 → 그 대회 상세', () => {
    expect(continueHrefOf({ kind: 'frame', row: { slug: 'ab-1' } })).toBe('/start/frame/?g=ab-1');
    expect(continueHrefOf({ kind: 'saved', row: { slug: 'ab-1' } })).toBe('/g/ab-1/');
    expect(shelfDetailUrl('ab-1')).toBe('/app-data/g/ab-1.json');
  });
  it('「저장한 대회 N건 모두 보기」 — 닫힌(404) 저장은 세지 않고, 상한 밖 저장은 센다', () => {
    expect(savedOpenCount(5, 5, 4)).toBe(4);
    expect(savedOpenCount(20, 8, 6)).toBe(18);
  });
});

describe('목록 행 비교 줄의 대상 — pool.json 행 끝(16번째 칸)에 태그를 덧붙인다(core decodePool은 앞 15칸만 읽어 그대로 호환)', () => {
  it('붙이고 읽기가 같은 값, 태그 없는 행은 빈 배열', () => {
    const rows = [['a', 'x'], ['b', 'y']] as unknown as unknown[][];
    const out = attachTargets(rows as never, new Map([['a', ['대학생', '청년']]]));
    expect(out[0]![out[0]!.length - 1]).toEqual(['대학생', '청년']);
    expect(targetsOf(out as never).get('a')).toEqual(['대학생', '청년']);
    expect(targetsOf(out as never).get('b')).toEqual([]);
  });
  it('망가진 칸은 빈 배열', () => {
    expect(targetsOf([['a', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 'x']] as never).get('a')).toEqual([]);
  });
});

describe('필터의 「N건 보기」와 목록 건수가 같은 자료를 센다(§67 AC-67-8)', () => {
  it('찾기 목록과 필터 화면 모두 거르기 대상(facetsOf)을 붙인다', () => {
    for (const f of ['FindScreen', 'FindFilter']) expect(read(`src/components/${f}.astro`), f).toMatch(/withTargets\(decodePool\((\w+)\), [^;]*facetsOf\(\1\)\)/);
  });
});

describe('첫 화면 구조 — 홈이 곧 탐색기', () => {
  const home = homeSrc();
  const find = read('src/components/FindScreen.astro');
  it('홈은 기존 찾기 화면(FindScreen)을 그대로 쓴다 — 검색칸·칩·필터·정렬·더 보기·위치 복원', () => {
    expect(home).toMatch(/<FindScreen home \/>/);
    for (const id of ['id="q"', 'id="flt"', 'data-chip', 'id="sort"', 'id="more-btn"', 'gk_find']) expect(find, id).toContain(id);
  });
  it('홈에 추천 질문 주 버튼·추천 선반이 없다(질문 흐름은 내 정보·빈 결과에서만)', () => {
    expect(home).not.toContain('bottomCta');
    expect(home).not.toContain('homeRows');
  });
  it('홈 제목은 core HOME_SHELF_COPY.exploreTitle, 찾기 머리의 뒤로 줄은 홈에서 빼고 /find/에선 유지', () => {
    expect(find).toContain('HOME_SHELF_COPY.exploreTitle');
    expect(find).toMatch(/\{!home && <BackLine/);
  });
  it('이어서 하기 구역은 기본 숨김, 스크립트가 core continueItems로 채운다', () => {
    expect(home).toMatch(/id="home-continue"[^>]*hidden/);
    expect(home).toContain('continueItems(');
  });
  it('목록 행은 비교 줄(core compareLine: 주최 · 대상) — 서버가 먼저 그린 행과 스크립트가 그린 행 모두', () => {
    expect(find).toContain('compareLine(');
    expect(read('src/components/RelatedRows.astro')).toContain('compareLine(');
  });
  it('필터에서 「N건 보기」·뒤로는 들어온 곳(홈 또는 /find/)으로 되감는다', () => {
    expect(read('src/components/FindFilter.astro')).toMatch(/\['\/find\/', '\/'\]\.includes/);
  });
  it('선반 글자는 core에서 — 문 코드에 손으로 쓰지 않는다', () => {
    for (const s of [HOME_SHELF_COPY.exploreTitle, HOME_SHELF_COPY.continueTitle, HOME_SHELF_COPY.frameSub]) { expect(home).not.toContain(s); expect(find).not.toContain(s); }
  });
});

describe('12/16 3판 실측 — PC 옆 공간·모바일 같은 기능·깨진 그림', () => {
  const home = homeSrc();
  const layout = read('src/layouts/Layout.astro');
  it('PC(≥1100px)는 3단: 탐색 목록이 주, 옆 칸은 이어서 하기 + 빠른 길(저장·마감 달력·팀원) — 같은 aside가 모바일에선 목록 위', () => {
    expect(home).toContain('<Layout');
    expect(home).toMatch(/<Layout[^>]*\bwide\b/);
    expect(home).toContain('class="home-grid"');
    expect(home).toMatch(/<div class="home-side" role="complementary"/);   // 「aside」는 공개물 금지 토큰(privacy.ts) — 낱말을 쓰지 않는다
    expect(home).not.toMatch(/<aside/);
    for (const href of ['/me/', '/week/', '/team/']) expect(home, href).toContain(`href="${href}"`);
    for (const k of ['quickTitle', 'savedLink', 'calendarLink', 'teamLink']) expect(home, k).toContain(`HOME_SHELF_COPY.${k}`);
    expect(home).toMatch(/@media \(min-width: 1100px\) \{[^}]*\.home-grid \{[^}]*grid-template-columns/);
  });
  it('Layout wide = 본문 폭을 넓힌다(다른 화면은 그대로 720)', () => {
    expect(layout).toMatch(/wide\?: boolean/);
    expect(layout).toMatch(/\.wrap\.wide \{/);
  });
  it('깨진 외부 그림은 모든 화면에서 접는다 — 오류를 잡아(capture) data-broken, CSS img[data-broken] 숨김', () => {
    expect(doorScript()).toMatch(/addEventListener\('error',function\(e\)\{[^}]*\},true\)/);   // 상세 ≤40KB — 인라인 대신 모든 화면이 받는 /door.js
    expect(layout).toContain('<style is:global>img[data-broken]{display:none!important}</style>');   // 범위(scoped) 스타일이면 다른 컴포넌트 그림에 안 닿는다(12/16 실측)
  });
});
