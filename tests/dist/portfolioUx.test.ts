import { siteData } from './_data.ts';
import { describe, it, expect } from 'vitest';
import { onScreen, shownElig, audienceOf } from './_screen.ts';
import { readFileSync } from 'node:fs';
import { isOpen } from '../../src/domain/freshness.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';

// SPEC §42 — 산출물 단정
const read = (p: string) => readFileSync(p, 'utf8');
describe('§42 산출물', () => {
  it('AC-179 홈: 카드 블록 없음, 진입 행은 마감 임박 뒤, portfolio.css 없음', () => {
    const h = read('dist/index.html');
    expect(h).not.toContain('pf-home');
    expect(h).not.toContain('portfolio.css');
    const row = h.indexOf('<a class="row" href="/portfolio/"');
    expect(row).toBeGreaterThan(h.indexOf('id="soon-h"'));
  });
  it('AC-182 트랙: 하단 고정 CTA 1개 = 작성 양식 복사하기', () => {
    const h = read('dist/portfolio/university/index.html');
    expect((h.match(/class="cta"/g) ?? []).length).toBe(1);
    expect(h).toMatch(/<a class="cta" href="#[a-z]+"[^>]*data-pf-template[^>]*>작성 양식 복사하기<\/a>/);
  });
  it('AC-185 웹은 토스 3D 이모지 없음', () => {
    // 세 문 통일 U2: 첫 화면은 3D 1개가 명세(화면당 그래픽 1개)라 이 시험 대상에서 뺐다
    // 홈의 추천·팀 문(§50 start-door 줄)은 문 그림이라 예외 — 그 밖 자리엔 없다
    const noDoor = (h: string) => h.replace(/<section class="rows start-door"[\s\S]*?<\/section>/, '');
    for (const p of ['dist/portfolio/index.html', 'dist/portfolio/university/index.html']) expect(noDoor(read(p))).not.toContain('static.toss.im');
  });
});
describe('§42 AC-184 상세', () => {
  it('인용이 칩 낱말뿐인 상세(「대학생」)는 인용 숨김, 칩은 남음 · 확인 못 한 분류칸은 칩도 없음(§67)', () => {
    // 23회차 r1(a454907): 칩과 같은 말뿐인 인용은 절 제목째 숨기고, 자격은 정보 행 「자격」의 칩 링크(「대학생」)로 남는다 — 같은 말을 두 번 싣지 않는다
    const cell = read('dist/g/2026-78ea4251/index.html'); // 원문 문장이 없는 분류칸 「대학생」 — 단정하지 않는다
    expect(cell).not.toContain('id="elig-q"'); expect(cell).not.toMatch(/<span class="il">자격<\/span><span class="iv"><a class="iv-tag"/);
    const l = onScreen(siteData().listings).find((x) => audienceOf(x).join() === '대학생' && x.eligibilityQuote && !shownElig(x) && !read(`dist/g/${x.slug}/index.html`).includes('iv-jump'));
    if (!l) return; // 그런 공고가 없는 날
    const h = read(`dist/g/${l.slug}/index.html`);
    expect(h).not.toContain('id="elig-q"');
    expect(h).not.toContain('<h2>누가 낼 수 있나요?</h2>');
    expect(h).toMatch(/<span class="il">자격<\/span><span class="iv"><a class="iv-tag" href="\/t\/[^"]+\/">대학생<\/a>/);
  });
});
describe('§43 산출물', () => {
  it('AC-190 → U5: 분류 목록에서 필터 화면 링크는 뺐고(0), 필터 페이지 주소는 열림 유지 — noindex + 하단 「N건 보기」', () => {
    const h = read('dist/c/contest/index.html');
    expect((h.match(/data-filter-link="\/c\/contest\/filter\/"/g) ?? []).length).toBe(0);
    expect(h).not.toContain('href="/c/contest/filter/"');
    const f = read('dist/c/contest/filter/index.html');
    expect(f).toContain('<meta name="robots" content="noindex"');
    expect(f).toMatch(/<a class="cta" href="\/c\/contest\/"[^>]*data-apply[^>]*>[\d,]+건 보기<\/a>/);
    expect(f).toContain('data-reset');
    expect(f).toMatch(/data-opt-due="7"/);
  });
  it('AC-191→§46 AC-208 → U6: 머리줄 오른쪽은 어느 화면이나 「내 정보」 하나(/check/ 링크는 머리줄에서 뺌), 홈·상세는 같은 자리', () => {
    expect(read('dist/check/index.html')).toMatch(/<nav class="me"[^>]*><a href="\/me\/"/);
    expect(read('dist/me/index.html')).not.toContain('<nav class="me"');
    expect(read('dist/index.html')).toMatch(/<nav class="me"[^>]*><a href="\/me\/"/);
    expect(read('dist/g/2026-78ea4251/index.html')).toMatch(/<nav class="me"[^>]*><a href="\/me\/"/);
  });
  it('AC-192 홈 분류는 행, 타일 없음 · 캘린더는 상자 없음', () => {
    expect(read('dist/index.html')).not.toContain('class="tile"');
    expect(read('dist/c/contest/cal/index.html')).toMatch(/class="cal-sub/);
  });
});
describe('§44 산출물', () => {
  it('AC-195 분류 목록: 하단 CTA 없음·상단 링크 있음·구독 아이콘 → cal 페이지·목록 끝 구독 절 없음', () => {
    const h = read('dist/c/contest/index.html');
    expect(h).not.toContain('class="cta-bar"');
    expect(h).toMatch(/<nav class="me"[^>]*><a href="\/me\/"/);
    expect(h).toContain('href="/c/contest/cal/"');
    expect(h).not.toContain('class="cal-sub"');
    expect(read('dist/c/contest/cal/index.html')).toContain('<meta name="robots" content="noindex"');
  });
  it('AC-196·197 적용 조건 줄 + 필터 화면 꼬리말 없음', () => {
    expect(read('dist/c/contest/index.html')).toContain('data-filter-summary');
    expect(read('dist/c/contest/filter/index.html')).not.toContain('class="foot"');
  });
  it('AC-200 → §112: 포트폴리오 공고 상세 = 내기 전에 확인하세요', () => {
    const kpr = siteData().listings.find((x) => x.slug === 'kpr-24-kpr-pr-e4e05e1e')!; // 1월 5일 마감 — 끝난 공고에는 이 칸이 없다
    expect(read('dist/g/kpr-24-kpr-pr-e4e05e1e/index.html').includes('내기 전에 확인하세요')).toBe(isOpen(kpr as never, buildDay(), buildTime()));
  });
});
