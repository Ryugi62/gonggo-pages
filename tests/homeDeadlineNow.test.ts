// 독립 검수 r2·r3 막힘(12/21): 홈이 시각이 지나 끝난 공고를 「오늘 마감」으로 보였다 — 목록·건수·달력·필터·저장이 한 판정(isOpen + 지금 시각)을 쓴다
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { openRowsNow, whenText } from '../src/application/findFlow.ts';
import { kstNow } from '../src/application/startFlow.ts';

const T = '2026-12-21';
const row = (slug: string, deadline: string | null, deadlineTime: string | null = null) => ({ slug, deadline, deadlineTime, rolling: !deadline });
const rows = [row('six', T, '18:00'), row('none', T), row('zero', T, '00:00'), row('next', '2026-12-22', '09:00'), row('past', '2026-12-20'), row('always', null)];
const at = (hm: string) => openRowsNow(rows, { today: T, hm }).map((r) => r.slug);

describe('지금 열린 줄만', () => {
  it('18:00 마감은 17:59에 보이고 18:00에 빠진다', () => {
    expect(at('17:59')).toEqual(['six', 'none', 'zero', 'next', 'always']);
    expect(at('18:00')).toEqual(['none', 'zero', 'next', 'always']);
  });
  it('서울 시각으로 날짜와 시각을 함께 읽는다', () => {
    expect(kstNow(new Date('2026-12-21T08:59:59Z'))).toEqual({ today: T, hm: '17:59' });
    expect(kstNow(new Date('2026-12-21T09:00:00Z'))).toEqual({ today: T, hm: '18:00' });
    expect(kstNow(new Date('2026-12-21T15:00:00Z'))).toEqual({ today: '2026-12-22', hm: '00:00' });
  });
  it('시각이 있으면 행에 시각까지, 00:00·없음은 날짜만', () => {
    expect(whenText(rows[0]!, T)).toBe('12월 21일(월) 18:00 마감');
    expect(whenText(rows[1]!, T)).toBe('12월 21일(월) 마감');
    expect(whenText(rows[2]!, T)).toBe('12월 21일(월) 마감');
    expect(whenText(rows[5]!, T)).toBe('상시 모집');
  });
  it('홈·필터·저장 목록이 모두 같은 판정을 거친다', () => {
    for (const f of ['FindScreen', 'FindFilter', 'MeScreen']) expect(readFileSync(`src/components/${f}.astro`, 'utf8'), f).toContain('openRowsNow(');
    expect(readFileSync('src/pages/index.astro', 'utf8')).toContain('openRowsNow(');
  });
});

describe('홈 첫 화면 확정안(디자이너 12/21)', () => {
  const home = readFileSync('src/pages/index.astro', 'utf8');
  const door = readFileSync('src/components/TossMiniappLink.astro', 'utf8');
  it('앱 문은 짧은 글자 칩, 읽어 주는 이름은 온전한 글자', () => {
    expect(home).toContain('<TossMiniappLink short="토스 앱 열기" />');
    expect(door).toContain('aria-label={short ? d.label : undefined}');
  });
  it('폰: 앱 문 44 · 검색칸 48 · 분류 칩 40 · 저장해도 목록 위 줄이 안 생긴다', () => {
    const m = home.split('@media (max-width: 799px)').slice(1).join('');
    expect(m).toMatch(/\.home-appdoor \.row \{[^}]*height: 44px/);
    expect(m).toMatch(/\.find-search \.flt-btn \{ height: 48px/);
    expect(m).toMatch(/\.find-chips \.chip \{ min-height: 40px/);
    expect(m).toContain('.home-side #home-continue { display: none; }');
    expect(m).toContain('.find-meta .sort { min-height: 36px; }');   // 44로 두면 첫 공고가 40.5%로 밀린다
    expect(m).toMatch(/\.home-side > \.compare-open:not\(\[hidden\]\) \{ flex: none; width: auto/);   // 2건 이상 저장하면 뜨는 「비교」도 같은 칩 — 폭 100%면 칩 줄이 250px로 늘었다
  });
  it('저장한 공고 칩에 저장 목록과 같은 수를 붙인다', () => {
    expect(home).toContain('data-saved-chip');
    expect(readFileSync('src/components/FindScreen.astro', 'utf8')).toContain('data-saved-chip');
  });
  it('PC 어두운 화면에서 고른 줄 바탕은 테마 색을 따른다', () => {
    expect(readFileSync('node_modules/@gonggokok/core/src/browser/preview.css', 'utf8')).toContain('--peek-soft:var(--brand-weak,var(--adaptiveBlue50,#edf5ff))');
  });
});
