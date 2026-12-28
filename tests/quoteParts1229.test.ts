import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { quotePart, quoteParts, foldedCount } from '../src/domain/quoteParts.ts';
import { buildPrepFrame, type Listing } from '@gonggokok/core';
import { frameBoard, kitLinesOf } from '../src/application/frameBoard.ts';
import { withCriteriaLines } from '../src/adapters/criteriaLinesFile.ts';

// SPEC §118 — 준비 화면의 평가항목 인용을 항목마다 한 줄로
describe('quotePart — 줄 하나를 이름, 배점, 설명 자리로', () => {
  it('AC-118-1 이름과 배점 사이의 부호만 자리로 바꾼다', () => {
    expect(quotePart('독창성 · 배점 10 · 상주만의 차별화된 아이디어')).toEqual({ kind: 'item', name: '독창성', score: '배점 10', desc: '상주만의 차별화된 아이디어' });
    expect(quotePart('Innovation (25 points)')).toEqual({ kind: 'item', name: 'Innovation', score: '25 points', desc: '' });
    expect(quotePart('Impact · Does it help?')).toEqual({ kind: 'item', name: 'Impact', score: '', desc: 'Does it help?' });
  });
  it('AC-118-2 배점이 한 줄에 둘 이상이면 떼지 않고, 합계와 소제목은 따로 둔다', () => {
    expect(quotePart('창의성 40점, 실용성 60점')).toEqual({ kind: 'text', name: '', score: '', desc: '창의성 40점, 실용성 60점' });
    expect(quotePart('합계 · 배점 100').kind).toBe('total');
    expect(quotePart('서류 심사:').kind).toBe('head');
  });
  it('AC-118-3 나눈 줄 전체에서 글자와 숫자가 더해지거나 빠지지 않는다', () => {
    const solid = (s: string) => [...s].filter((c) => /[\p{L}\p{N}%]/u.test(c)).sort().join('');
    const table = JSON.parse(readFileSync('data/criteria-lines.json', 'utf8')) as Record<string, { lines: string[] }>;
    const lines = Object.values(table).flatMap((t) => t.lines);
    expect(lines.length).toBeGreaterThan(100);
    expect(lines.filter((l) => { const p = quotePart(l); return solid(p.name + p.score + p.desc) !== solid(l); })).toEqual([]);
  });
});
describe('quoteParts — 어느 줄을 쓰나', () => {
  const kit = { q: '창의성 40 완성도 60', lines: ['창의성 · 배점 40', '완성도 · 배점 60'] };
  it('AC-118-4 인용이 나눈 때와 같을 때만 나눈 줄을 쓴다', () => {
    expect(quoteParts(kit.q, kit)?.map((p) => p.name)).toEqual(['창의성', '완성도']);
    expect(quoteParts('창의성 50 완성도 50', kit)).toBeNull();
    expect(quoteParts('창의성  40 완성도 60 …', kit)?.length).toBe(2);   // 띄어쓰기만 다르다
  });
  it('AC-118-4 나눈 줄이 없으면 상세처럼 목록 표시에서 나누고, 그래도 한 줄이면 지금 모양(null)', () => {
    expect(quoteParts('주제 이해 30점 - 창의성 40점 - 완성도 30점', null)?.map((p) => [p.name, p.score])).toEqual([['주제 이해', '30점'], ['창의성', '40점'], ['완성도', '30점']]);
    expect(quoteParts('창의성, 완성도 - 전달력', null)).toBeNull();
    expect(quoteParts(null, null)).toBeNull();
  });
});
describe('foldedCount — 접었을 때 보이는 줄 수', () => {
  const p = (n: number, head = -1) => Array.from({ length: n }, (_, i) => ({ kind: i === head ? 'head' as const : 'item' as const, name: 'a', score: '', desc: '' }));
  it('AC-118-5 일곱까지 다, 여덟부터 여섯, 여섯째가 소제목이면 다섯', () => {
    expect([foldedCount(p(5)), foldedCount(p(7)), foldedCount(p(8)), foldedCount(p(13)), foldedCount(p(9, 5))]).toEqual([5, 7, 6, 6, 5]);
  });
});
describe('자료', () => {
  it('AC-118-7 사이트 단추 글은 심사 기준으로 보이지 않는다', () => {
    const l = { slug: 'a', name: '참가기업 모집', category: '지원사업', deadline: '2027-01-31', deadlineTime: null, rolling: false, url: 'https://ex.org/a', organizer: null, prize: null, eligibilityQuote: null, constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null, kit: { criteriaQuote: '증빙서류 목록.hwpx 바로보기 다운로드 정보에 만족하셨나요? 1점 2점', purposeQuote: null, judgesQuote: null, source: 'u' } } as Listing;
    expect(frameBoard(buildPrepFrame(l, '2026-12-29'), null).criteria).toMatchObject({ quote: null, badge: '보통 보는 기준 · 공식 아님' });
  });
  it('AC-118-6 공고 자료의 나눈 줄을 그 공고 것만, 인용과 함께 읽는다', () => {
    const kit = withCriteriaLines({ criteriaQuote: 'ㄱ 1', source: 'u' }, { u: { q: 'ㄱ 1', lines: ['ㄱ', '1'] } });
    expect(kitLinesOf({ slug: 'a', raw: { kit } }, 'a')).toEqual({ q: 'ㄱ 1', lines: ['ㄱ', '1'] });
    expect(kitLinesOf({ slug: 'a', raw: { kit } }, 'b')).toBeNull();
    expect(kitLinesOf({ slug: 'a', raw: { kit: { criteriaQuote: 'ㄱ 1' } } }, 'a')).toBeNull();
    expect(kitLinesOf(null, 'a')).toBeNull();
  });
});
