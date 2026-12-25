// SPEC §71 AC-71-6·7 — 시각이 지난 부문은 바로 빼고, 날짜와 요일은 한 덩어리.
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { keepDate } from '../src/domain/format.ts';
import { cardMeta } from '../src/application/picksNav.ts';

const src = (p: string) => readFileSync(p, 'utf8');
it('1월 24일(일)은 칸과 괄호에서 안 갈라지고, 연도와 부문 이름은 떨어져도 된다', () => {
  expect(keepDate('고등부 2027년 1월 8일(금), 중등부 1월 24일(일) 마감')).toBe('고등부 2027년 1월\u00a08일\u2060(금), 중등부 1월\u00a024일\u2060(일) 마감');
  expect(keepDate('6월 12일 경연')).toBe('6월\u00a012일 경연');
  expect(keepDate('상시 모집')).toBe('상시 모집');
});
it('마감 날짜를 그리는 화면은 모두 같은 묶기를 쓴다', () => {
  for (const p of ['components/RelatedRows', 'components/ListingItem', 'components/ClauseCollection', 'components/DetailFit', 'components/MeScreen', 'components/FindScreen', 'components/StartPicks', 'components/StartReview', 'pages/check', 'pages/index', 'pages/digest/[date]', 'pages/solo/[date]', 'pages/ai-ok/[date]', 'pages/c/contest/[bundle]/index']) expect(src(`src/${p}.astro`), p).toMatch(/keepDate\(|setKept\(/);
});
it('마감 시각이 지난 부문은 카드와 후기 고르기에서도 건너뛴다', () => {
  const l = { deadline: '2027-01-04', organizer: 'YG', tracks: [{ label: '대구·부산', deadline: '2027-01-04', time: '12:00' }, { label: '서울', deadline: '2027-01-18', time: '12:00' }] };
  expect(cardMeta(l, '2027-01-04', '11:00')).toContain('대구');
  expect(cardMeta(l, '2027-01-04', '13:00')).not.toContain('대구');
  expect(cardMeta(l, '2027-01-04', '13:00')).toContain('서울');
  for (const p of ['MeScreen', 'FindScreen', 'StartPicks', 'StartReview']) expect(src(`src/components/${p}.astro`), p).toContain('kstNow().hm');
});
