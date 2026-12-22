import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
// SPEC §66 AC-66-6~9 — 12/22 독립 채점 r1~r3 지적이 산출물에서 0인지 전수로 본다
const pages = readdirSync('dist/g').filter((s) => existsSync(`dist/g/${s}/index.html`)).map((s) => [s, readFileSync(`dist/g/${s}/index.html`, 'utf8')] as const).filter(([, h]) => h.includes('id="body-h"'));
const panel = (h: string) => h.slice(h.indexOf('<h2 id="body-h"'), h.indexOf('</section>', h.indexOf('id="body-h"')));
const bad = (f: (h: string) => boolean) => pages.filter(([, h]) => f(h)).map(([s]) => s).slice(0, 5);
describe('어떤 공고인가요? 칸', () => {
  it('실린 쪽이 있다', () => expect(pages.length).toBeGreaterThan(1500));
  it('미리보기도 펼친 글도 이름표로 끝나지 않고, 이름표가 연달아 나오지 않는다', () => {
    expect(bad((h) => /<\/h3>\s*(?:<details|<h3|<button|$)/.test(panel(h)))).toEqual([]);
  });
  it('앱 초안 홍보보다 먼저 나온다', () => expect(bad((h) => { const d = h.indexOf('class="bridge-card"'); return d > 0 && d < h.indexOf('id="body-h"'); })).toEqual([]));
  it('영어 원문뿐이면 한국어 안내 한 줄이 있고, 한글이 있으면 없다', () => {
    expect(bad((h) => { const p = panel(h); const body = [...p.matchAll(/<(?:p class="sub"|h3)[^>]*>([^<]*)</g)].map((m) => m[1]).join(''); return /[가-힣]/.test(body) === p.includes('class="body-en"'); })).toEqual([]);
  });
  it('접는 칸은 끝의 접기 단추 하나를 가지고, 모든 쪽이 원문 안내로 끝난다', () => expect(bad((h) => { const p = panel(h); return (p.includes('<details') && p.split('>접기<').length !== 2) || !p.includes('일부만 옮겼어요'); })).toEqual([]));
  it('「:」로 끝나는 줄에서 글이 끊기지 않는다', () => expect(bad((h) => /[:：]<\/p>\s*(?:<details|<h3|<button|<p class="small)/.test(panel(h)))).toEqual([]));
  it('입금 계좌·예금주·깨진 기호가 없다', () => expect(bad((h) => /예금주|은행[^\d<]{0,6}\d[\d-]{8,}|&amp;[a-z]+\d*;/.test(panel(h)))).toEqual([]));
  it('참가비 밑에 심사평 값이 오지 않는다(ISAC)', () => expect(panel(readFileSync('dist/g/3-isac-0b150de6/index.html', 'utf8')).replace(/<[^>]+>/g, '|')).toMatch(/참가비\|+연주 1건당 일반 접수 5,000엔[^|]*\|+심사평\|+연주 1건당 3,000엔 추가/));
  it('깨진 심사 기준 인용이 없다', () => expect(readFileSync('dist/g/no-mercy-markets-mock-stock-competition-bbfb0f9e/index.html', 'utf8')).not.toContain('극대화에 없음)'));
});
