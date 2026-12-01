import { describe, it, expect } from 'vitest';
import { renderPortfolio } from '../src/portfolio/render.ts';
import { selectedExampleId } from '../src/portfolio/select.ts';
import { PORTFOLIO, OPPORTUNITIES } from '../src/portfolio/content.ts';
import { quoteAddsInfo } from '../src/domain/displayText.ts';
import { appDoor } from '../src/domain/tossLink.ts';

// SPEC §42 — 12/01 검수 3인(51·55·48) 반영
const NOW = Date.parse('2026-12-01T00:00:00+09:00');
describe('§42 포트폴리오 화면', () => {
  it('AC-180 허브: 트랙 3개 = .rows > a.row, 회색 카드 없음, 위치 줄', () => {
    const h = renderPortfolio('web', undefined, NOW);
    expect(h).not.toContain('pf-entries');
    expect((h.match(/<a class="row" href="\/portfolio\/(university|school|career)\/"/g) ?? []).length).toBe(3);
    expect(h).toMatch(/<nav class="crumb"/);
  });
  it('AC-181 트랙: 칩·행 부품, 상자 겹 제거, 안내 방향, 토스 문구 통일', () => {
    const h = renderPortfolio('web', 'university', NOW, new Set(OPPORTUNITIES.university.map((o) => o.slug)));
    expect(h).toMatch(/<nav class="crumb"[^>]*>.*포트폴리오 준비/s);
    expect(h).toMatch(/<a class="chip gray"[^>]*data-pf-choice=/); // §46 AC-210 목록과 같은 칩
    expect(h).not.toContain('pf-sample');
    expect(h).not.toContain('pf-opportunity');
    expect(h).not.toContain('data-pf-op-share');
    expect(h).toContain(`<p class="pf-muted">위 예시는 가상이에요`);
    expect(h).toContain(appDoor().label);
    const open = OPPORTUNITIES.university.filter((o) => Date.parse(o.closes) > NOW);
    if (open.length) expect(h).toMatch(new RegExp(`<a class="row" href="/g/${open[0].slug}/"`));
  });
  it('AC-182 트랙: 예시 안 양식 복사 버튼 없음, 직접 복사 칸은 예시마다 안에', () => {
    const h = renderPortfolio('web', 'university', NOW);
    expect(h).not.toMatch(/<button[^>]*data-pf-template/);
    for (const e of PORTFOLIO.university.examples) {
      const block = h.slice(h.indexOf(`id="${e.id}"`), h.indexOf('</section>', h.indexOf(`id="${e.id}"`)));
      expect(block).toContain('data-pf-copy-fallback');
    }
  });
  it('AC-183 해시 없으면 첫 예시', () => {
    const [a, b] = PORTFOLIO.university.examples;
    expect(selectedExampleId('university', '')).toBe(a.id);
    expect(selectedExampleId('university', `#${b.id}`)).toBe(b.id);
    expect(selectedExampleId('university', '#nope')).toBe(a.id);
  });
});
describe('§42 AC-184 상세 자격 인용 중복', () => {
  it('인용 낱말이 모두 태그면 숨김', () => {
    expect(quoteAddsInfo('대학생', ['대학생'])).toBe(false);
    expect(quoteAddsInfo('대학생, 일반인', ['대학생', '일반인'])).toBe(false);
    expect(quoteAddsInfo('대학생', [])).toBe(true);
    expect(quoteAddsInfo('만 19~34세 경남 거주 청년', ['청년'])).toBe(true);
    // §44 AC-199 같은 뜻 낱말
    expect(quoteAddsInfo('제한없음', ['누구나'])).toBe(false);
    expect(quoteAddsInfo('제한 없음', ['누구나'])).toBe(false);
    expect(quoteAddsInfo('일반인, 대학생', ['누구나', '대학생'])).toBe(false);
    expect(quoteAddsInfo('제한없음', ['대학생'])).toBe(true);
  });
});
