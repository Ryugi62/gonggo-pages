// 자격 인용이 화면에 실리는 조건 한 곳(웹 23회차 r1 a454907 「누구나」 한 번 + 실서비스 배포 관문 12/08).
// 칩(자격 행 값)과 같은 말뿐인 짧은 인용만 숨긴다 — 「대한민국 국민 누구나」처럼 칩에 없는 말이 남으면 숨기지 않는다(자격 원문 소멸 0).
// 숨기면 FAQPage의 「누가 낼 수 있나요?」도 같이 뺀다(화면에 없는 질문은 구조화 데이터에도 없다).
import { describe, it, expect } from 'vitest';
import { eligQuoteShown } from '../src/domain/displayText.ts';
import { pageFaq } from '../src/domain/searchLanding.ts';

const mk = (o: any) => ({ eligibilityQuote: null, clauses: [], tags: [], aiUse: 'UNSTATED', ...o }) as any;

describe('eligQuoteShown', () => {
  it('칩과 같은 낱말뿐이면 숨김', () => {
    expect(eligQuoteShown(mk({ eligibilityQuote: '대학생', tags: ['대학생'] }))).toBeUndefined();
    expect(eligQuoteShown(mk({ eligibilityQuote: '누구나 가능', tags: ['누구나'] }))).toBeUndefined();
  });
  it('칩에 없는 말이 남으면 싣는다 — 대한민국 국민 누구나, 만 19세 이상 대학생', () => {
    const a = '📌응모자격 대한민국 국민 누구나! 📌응모방법';
    expect(eligQuoteShown(mk({ eligibilityQuote: a, tags: ['누구나'] }))).toBe(a);
    const b = '만 19세 이상 대학생';
    expect(eligQuoteShown(mk({ eligibilityQuote: b, tags: ['대학생'] }))).toBe(b);
  });
  it('인용이 없으면 ELIGIBILITY 조항 문장이 자격 자리', () => {
    const q = '대한민국 국적의 만 39세 이하 청년';
    expect(eligQuoteShown(mk({ clauses: [{ kind: 'ELIGIBILITY', quote: q }], tags: ['청년'] }))).toBe(q);
  });
});

describe('pageFaq', () => {
  it('자격 인용을 숨기면 「누가 낼 수 있나요?」 질문도 뺀다', () => {
    const l = mk({ eligibilityQuote: '대학생', tags: ['대학생'] });
    expect(pageFaq(l, false).map((f) => f.q)).not.toContain('누가 낼 수 있나요?');
    expect(pageFaq(l, true).map((f) => f.q)).toContain('누가 낼 수 있나요?');
  });
});
