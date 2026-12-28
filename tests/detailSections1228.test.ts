import { describe, it, expect } from 'vitest';
import { topPrize, takeWho, criteriaInBody } from '../src/application/detailSections.ts';
import { noticeParts } from '../src/application/noticeDoc.ts';
import type { PublicListing } from '../src/domain/listing.ts';

// SPEC §112 — 웹 상세 새 모양(정한모양-웹상세 12/28)
describe('§112 첫머리 상금', () => {
  const p = (...ls: string[]) => topPrize(['## 시상 내역', ...ls]);
  it('시상 묶음의 가장 큰 상 하나', () => {
    expect(p('대상 1팀 : 상금 500만 원', '최우수상 200만 원')).toBe('대상 500만 원');
    expect(p('최우수상(1명) 2,000,000원')).toBe('최우수상 200만 원');
  });
  it('금액이 둘, 부문마다 다름, 현금이 아님, 최대면 말하지 않는다', () => {
    for (const x of [['대상 500만 원, 부상 100만 원'], ['대상 500만 원', '대상 300만 원'], ['대상 상품권 50만 원'], ['총상금 최대 500만 원'], ['대상 지원금 500만 원']]) expect(p(...x)).toBeNull();
    expect(topPrize(['## 지원 내용', '대상 500만 원'])).toBeNull();
  });
});
describe('§112 자격은 한 번', () => {
  it('자격 묶음을 통째로 옮기고 나머지는 그대로', () => expect(takeWho(['가', '## 참가 자격', '대학생', '4인 이내', '## 시상', '상장'], '## 참가 자격')).toEqual({ who: ['대학생', '4인 이내'], left: ['가', '## 시상', '상장'] }));
  const L = { slug: 'a', name: '가', category: '공모전', organizer: '나', url: 'https://a.kr', prize: null, deadline: '2027-01-05', rolling: false, eligibilityQuote: null, clauses: [], tags: [], aiUse: 'UNSTATED', constraints: {} } as unknown as PublicListing;
  const lines = ['## 공모 주제', '자유', '## 참가 자격', '대학생'];
  it('자격 칸이 비면 본문에서 옮기고 본문에는 안 남는다', () => {
    const p = noticeParts({ l: L, closed: false, lines, audience: [] });
    expect(p.whoAll).toEqual(['대학생']); expect(p.body.lead).toEqual(['## 공모 주제', '자유']); expect(p.full).toEqual(lines);
  });
  it('마감된 공고는 본문도 자격 묶음도 없다', () => expect(noticeParts({ l: L, closed: true, lines, audience: [] }).body).toEqual({ lead: [], rest: [], who: null }));
});
it('§112 심사 기준이 본문에 있을 때만 겹친 것으로 본다', () => {
  expect(criteriaInBody(['창의성 30점 완성도 70점'], ['## 심사 기준', '창의성 30점', '완성도 70점'])).toBe(true);
  expect(criteriaInBody(['창의성 30점 완성도 70점'], ['## 시상', '창의성 30점 완성도 70점'])).toBe(false);
});
