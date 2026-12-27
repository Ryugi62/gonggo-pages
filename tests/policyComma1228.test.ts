import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { quoteLines } from '../src/domain/displayText.ts';
import { spacePolicyCommas, tidyElig } from '../src/domain/bodyElig.ts';

// SPEC §102 — 온통청년 자격 칸은 여러 값을 쉼표로만 이어 준다(「대학 재학,대졸 예정」)
describe('온통청년 자격 칸의 쉼표 뒤 한 칸', () => {
  it.each([
    ['연령 19~29세 · 학력 대학 재학,대졸 예정,대학 졸업 · 취업 제한없음', '연령 19~29세 · 학력 대학 재학, 대졸 예정, 대학 졸업 · 취업 제한없음'],
    ['학력 제한없음 · 취업 미취업자,(예비)창업자,단기근로자', '학력 제한없음 · 취업 미취업자, (예비)창업자, 단기근로자'],
    ['학력 제한없음 · 취업 제한없음 · <지원대상> ①,②,③ 모두 충족', '학력 제한없음 · 취업 제한없음 · <지원대상> ①, ②, ③ 모두 충족'],
  ])('%s', (q, want) => { expect(spacePolicyCommas(q)).toBe(want); expect(tidyElig(q)).toBe(want); expect(tidyElig(want)).toBe(want); });
  it.each(['학력 제한없음 · 취업 재직자 · 월 1,500,000원 이하', '학력 대학 재학, 대졸 예정', '학력 대학 재학 · 자격을 갖추고,…', '학교,학과 상관없이', '초,중,고 청소년'])('그대로 둔다: %s', (q) => expect(spacePolicyCommas(q)).toBe(q));
  it('쉼표로 이은 번호는 한 줄, 항목 번호는 줄마다', () => expect(quoteLines('<지원대상> ①, ②, ③ 모두 충족 ① 육아휴직자 ② 자녀')).toEqual(['<지원대상>', '①, ②, ③ 모두 충족', '① 육아휴직자', '② 자녀']));
  it('실린 온통청년 자료에 붙은 쉼표가 없다(접수가 닫힌 안내도)', () => {
    const all = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as { slug: string; url: string; eligibilityQuote: string | null; clauses: { quote: string }[] }[];
    const youth = all.filter((l) => l.url.includes('youthcenter.go.kr'));
    expect(youth.length).toBeGreaterThan(50);
    expect(youth.filter((l) => [l.eligibilityQuote ?? '', ...l.clauses.map((c) => c.quote)].some((q) => /,(?=[^\s\d…])|(?<=\D),(?=\d)/.test(q))).map((l) => l.slug)).toEqual([]);
  });
});
