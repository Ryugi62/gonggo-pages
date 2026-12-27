// 12/26 전체 재기 10쪽 — 띄어쓰기 없이 붙은 닫는 괄호가 옛 사파리에서 줄 첫머리에 혼자 남았다(100%⏎), 21일⏎)', 턴형)⏎」, 어때?⏎]).
// 닫는 괄호 묶음은 앞 글자와, 겹친 닫는 괄호끼리도 한 덩어리. 글자는 그대로, 한글 뒤 홑 닫는 괄호(지원))는 그대로 둔다
import { describe, it, expect } from 'vitest';
import { keepParts } from '../src/domain/format.ts';

/** 걸릴 자리: 붙은 닫는 괄호 묶음 중 앞 글자가 한글·영어 낱말이 아니거나(%, ., ?, !, 숫자, 다른 괄호) 묶음이 둘 이상인 것.
 *  그 묶음과 앞 글자가 한 덩어리(keep) 안에 다 들어야 한다 */
const loose = (s: string) => {
  const p = keepParts(s), spans: [number, number, boolean][] = [];
  let at = 0;
  for (const x of p) { spans.push([at, at + x.text.length, x.keep]); at += x.text.length; }
  const bad: string[] = [];
  for (const m of s.matchAll(/(?<=\S)[)\]】」』〉》]+['’”]?/g)) {
    const before = s[m.index! - 1]!;
    if (m[0].length < 2 && /[가-힣A-Za-z]/.test(before)) continue;
    const a = m.index! - 1, b = m.index! + m[0].length;
    if (!spans.some(([x, y, k]) => k && x <= a && y >= b)) bad.push(s.slice(Math.max(0, a - 3), b));
  }
  return bad;
};
const cases = [
  '출자 조 100%), 지원',
  '접수(9월 21일)\'이 마감',
  '「기존 패턴형)」 참가',
  '(2025.12.30.), 제출',
  '(국비 최대 3%) 지원',
  '「교육비 지원)」을 받는다',
  '(법인을 설립해야 함.) 단',
  '『스의 사정』) 원작',
  '봄날엔 [봄날엔, Ai런 맛 어때?] 공모전',
  '「RAS ON! 나의 하루를 담다!」- RAS 실천',
  '(1,000원) 지급',
];
describe('붙은 닫는 괄호는 앞 글자와 한 줄', () => {
  for (const s of cases) it(s, () => {
    expect(loose(s)).toEqual([]);
    expect(keepParts(s).map((p) => p.text).join('')).toBe(s);
  });
  it('묶음은 글(inline)이다 — 크롬 줄 모양 그대로', () => {
    const p = keepParts('출자 조 100%), 지원').find((x) => x.text.includes(')'));
    expect(p?.inline).toBe(true);
  });
  it('한글 뒤 홑 닫는 괄호는 묶지 않는다', () => {
    expect(keepParts('공고 원문(지원사업 안내) 보기').filter((p) => p.keep).map((p) => p.text)).toEqual(['(지']);
  });
});
describe('묶음은 띄어쓰기나 괄호에서 시작한다 — 크롬이 낱말 가운데서 줄을 바꾸지 않게', () => {
  const inl = (s: string) => keepParts(s).filter((p) => p.inline).map((p) => p.text);
  it('낱말 통째로', () => {
    expect(inl('여유 있게 올려 주세요.)')).toEqual(['주세요.)']);
    expect(inl('「RAS ON! 나의 하루를 담다!」- RAS')).toEqual(['「RAS', '담다!」']);
    expect(inl('일경험 지원사업(인턴형)」 참여')).toEqual(['(인턴형)」']);
    expect(inl('제2025-1914호(‘25.12.30.), 제')).toEqual(['(‘25.12.30.),']);   // 12/27 쉼표까지
  });
  it('한자 뒤 홑 닫는 괄호는 그대로', () => {
    expect(inl('동아리 온담(溫談) 모집')).toEqual(['(溫']);
  });
});
describe('영어 낱말 뒤 붙은 닫는 괄호는 그대로', () => {
  it('(IIIT), 는 전처럼 (IIIT 만', () => {
    expect(keepParts('Information Technology (IIIT), Bhagalpur').filter((p) => p.inline).map((p) => p.text)).toEqual(['(IIIT']);
  });
});
