// 잘린 평가 인용 공고 → 이미 가진 원문(.cache/orig)으로 다시 읽기. 원문이 없으면 그대로(새로 긁지 않는다).
import { describe, expect, it } from 'vitest';
import { extendKitFromOriginals } from '../scripts/criteria-originals.ts';

const BODY = 'Impact How much impact can this project have? Creativity and innovation How original is this project? Execution How successfully is the idea developed? Presentation How clearly did the team explain the results?';
const PAGE = `<html><body><h2>Judging Criteria</h2><p>${BODY}</p><p>Questions? Email the hackathon manager</p></body></html>`;
const CUT = 'Impact How much impact can this project have? Creativity and innovation How original is this project? Execution How…';
const mk = (url: string, q: string | null) => ({ url, kit: q ? { criteriaQuote: q, purposeQuote: null, judgesQuote: null, source: url } : null }) as never;

describe('잘린 평가 인용 원문 재판독', () => {
  it('원문이 있으면 잘린 인용을 전문으로 바꾸고 건수를 센다', () => {
    const r = extendKitFromOriginals([mk('https://a.example/1', CUT)], (u) => (u === 'https://a.example/1' ? PAGE : null));
    expect(r.count).toBe(1);
    expect((r.listings[0] as { kit: { criteriaQuote: string } }).kit.criteriaQuote).toBe(BODY);
  });
  it('원문이 없거나 잘리지 않았으면 그대로 — 건수 0', () => {
    const a = mk('https://a.example/2', CUT);
    const b = mk('https://a.example/3', BODY);
    const r = extendKitFromOriginals([a, b, mk('https://a.example/4', null)], (u) => (u.endsWith('/3') ? PAGE : null));
    expect(r.count).toBe(0);
    expect(r.listings[0]).toBe(a);
    expect(r.listings[1]).toBe(b);
  });
});
