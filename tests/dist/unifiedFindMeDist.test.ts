// U5·U6 빌드 결과 — 보관 5종(주소·200·사이트맵 유지, 흐름 링크 0) + 찾기·상세·내 정보·404 실물.
import { supplyFloor } from '../_supplyFloor.ts';
import { firstRows, FIND_ROW } from './_rules.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { SCREEN_COPY, EMPTY_STATE, NO_GHOSTWRITING, picksCta } from '@gonggokok/core';
import { NO_GHOSTWRITING_BAR } from '../../src/application/frameBoard.ts';
import { ARCHIVED_PAGES, archivedPathsIn } from '../../src/application/archivedPages.ts';

const html = (p: string) => readFileSync(p, 'utf8');
const pageOf = (path: string) => html(`dist${path}index.html`);
const sitemap = html('dist/sitemap.xml');
const dated = (prefix: string): string[] => {
  const dir = `dist${prefix}`;
  if (existsSync(`${dir}index.html`)) return [prefix];
  return readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`${dir}${d.name}/index.html`)).map((d) => `${prefix}${d.name}/`);
};
/** 주 흐름 화면 — 첫 화면·찾기·내 정보·질문·맞는 대회·준비 틀·구독 결정·404, 상세 표본 */
const flowPages = (): string[] => {
  const slug = readdirSync('dist/g').find((d) => existsSync(`dist/g/${d}/index.html`))!;
  return ['/', '/find/', '/me/', '/start/', '/start/picks/', '/start/frame/', '/start/subscribe/', `/g/${slug}/`].map((p) => `dist${p}index.html`).concat(['dist/404.html']);
};

describe('U6 보관 5종 — 시험 3', () => {
  it('① 200 유지: 5종 주소가 모두 열린다(파일이 있다)', () => {
    for (const p of ARCHIVED_PAGES) expect(dated(p.prefix).length, p.prefix).toBeGreaterThan(0);
  });
  it('② 사이트맵 유지: 사이트맵에 있어야 하는 것은 그대로 있다(/pro/는 처음부터 사이트맵 밖)', () => {
    // 사이트맵에는 현재 정리 기준일 주소(+이미 공개한 날짜)만 — 옛 날짜 폴더 전부가 아니라 「사이트맵에 오른 모든 보관 주소가 열리고, 날짜 없는 것은 그대로 있다」
    const locs = [...sitemap.matchAll(/<loc>https:\/\/gonggo\.oaksoo\.com([^<]+)<\/loc>/g)].map((m) => m[1]);
    for (const p of ARCHIVED_PAGES.filter((x) => x.inSitemap)) {
      const inMap = locs.filter((u) => u.startsWith(p.prefix));
      expect(inMap.length, p.prefix).toBeGreaterThan(0);
      for (const u of inMap) expect(existsSync(`dist${u}index.html`), u).toBe(true);
    }
    expect(sitemap).not.toContain('/pro/');
  });
  it('③ 흐름 링크 0: 주 흐름 화면 어디에도 보관 주소로 가는 링크가 없다', () => {
    for (const f of flowPages()) expect(archivedPathsIn(html(f)), f).toEqual([]);
  });
});

describe('U5 찾기 실물', () => {
  const f = pageOf('/find/');
  it('검색칸 + 칩 3 + 순서 = 4(≤5), 필터 시트·모달 없음, 앞 30행이 서버에 있다', () => {
    expect(f).toContain(`placeholder="${SCREEN_COPY.find.search}"`);
    expect((f.match(/data-chip=/g) ?? []).length).toBe(3);
    expect(f).toContain('id="sort"');
    expect(f).not.toMatch(/<dialog|role="dialog"|filter-sheet/);
    expect((f.match(FIND_ROW) ?? []).length).toBe(firstRows().length);
  });
  it('분류·대상·주별 내부 링크는 접힌 「분류별로 보기」에 남는다', () => {
    expect(f).toContain('<section class="find-more"');
    expect(f).not.toContain('<details');
    expect(f).toContain('id="more-btn"');
    expect(f).toContain('href="/c/contest/"');
    expect(f).toContain('href="/week/"');
  });
  it('팀원 찾기·포트폴리오는 주 흐름(찾기 본문)에서 뺐다', () => {
    expect(f).not.toContain('href="/team/"');
    expect(f).not.toContain('href="/portfolio/"');
  });
  it('머리줄 오른쪽은 내 정보 하나 · 「내가 낼 수 있나요?」 링크 없음', () => {
    expect(f).toContain('<nav aria-label="주요 메뉴"><a href="/me/">내 정보</a></nav>');
    expect(f).not.toContain('>내가 낼 수 있나요?<');
  });
});

describe('U5 상세 실물', () => {
  const list = readdirSync('dist/g').filter((d) => existsSync(`dist/g/${d}/index.html`));
  const open = list.map((s) => pageOf(`/g/${s}/`)).filter((h) => h.includes('id="fit-line"'));
  it('열린 상세에는 판정 줄·원문 한 줄·저장 토글·주 버튼 picksCta() 하나(채운 버튼 1개)', () => {
    expect(open.length).toBeGreaterThan(0);
    const h = open[0];
    expect(h).toContain(SCREEN_COPY.detail.source);
    expect(h).toContain('id="save-btn"');
    expect((h.match(/class="cta"/g) ?? []).length).toBe(1);
    expect([picksCta(true), picksCta(false)].some((t) => h.includes(`>${t}</a>`))).toBe(true);   // 맨 앞 공고가 글을 안 쓰는 지원이면 「준비 시작하기」
  });
  it('판정 줄은 제목·마감 요약 바로 아래(첫 화면 안) — AI 배지·누가 낼 수 있나요보다 앞', () => {
    const h = open.find((x) => x.includes('<h2>누가 낼 수 있나요?'))!;
    expect(h.indexOf('id="fit-line"')).toBeLessThan(h.indexOf('<h2>누가 낼 수 있나요?'));
    expect(h.indexOf('id="fit-line"')).toBeGreaterThan(h.indexOf('aria-label="마감"'));
  });
  it('팀 대회 상세에만 「팀원 찾기」 행이 있다', () => {
    const withTeam = list.filter((s) => pageOf(`/g/${s}/`).includes('data-act="team"'));
    supplyFloor('목록 공고 중 팀원 찾기 행', withTeam.length, 10);
    expect(withTeam.length).toBeLessThan(list.length * 0.1);
  });
  it('공유 모드 상세·공고 원문 주 버튼 없음 · 상세의 추천 입구는 주 버튼 하나뿐', () => {
    for (const h of open.slice(0, 50)) expect(h).not.toContain('조건 5개만 고르면');
  });
});

describe('U6 내 정보·404 실물', () => {
  const m = pageOf('/me/');
  it('행: 저장한 대회(첫 줄) → 내 상황·관심 분야 + 대필 안 함 한 줄(전문 그대로) — 알림 행은 기능이 생길 때까지 숨김(5회차)', () => {
    const at = ['savedRow', 'answersRow'].map((k) => m.indexOf(SCREEN_COPY.me[k]!));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(m).toContain(NO_GHOSTWRITING);   // 웹 검수3 r1: 세 문 같은 글자 — core NO_GHOSTWRITING 바이트 그대로
    expect(m).not.toContain(NO_GHOSTWRITING_BAR);
  });
  it('알림 약속 0 — 행·안내문이 없다(5회차: 보내지 않는 기능은 숨긴다)', () => {
    expect(m).not.toContain(SCREEN_COPY.me.alertRow!);
    expect(m).not.toContain('알림을 보내지');
  });
  it('저장이 비면 3D + 한 줄만 — 주 버튼 없음(U9 2차: core me.cta null)', () => {
    expect(m).toContain(EMPTY_STATE.emoji);
    expect(m).toContain(SCREEN_COPY.saved.empty);
    expect(m).not.toContain(`>${EMPTY_STATE.cta}</a>`);
  });
  it('404는 같은 꼴 + 주 버튼 「나한테 맞는 대회 보기」 하나', () => {
    const n = html('dist/404.html');
    expect(n).toContain(EMPTY_STATE.emoji);
    expect((n.match(/class="cta"/g) ?? []).length).toBe(1);
    expect(n).toContain(`>${EMPTY_STATE.cta}</a>`);
  });
});
