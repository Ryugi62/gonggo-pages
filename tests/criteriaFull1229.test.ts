// SPEC §122 — 심사 기준을 원문 끝까지
import { describe, expect, it } from 'vitest';
import { SITE_BUTTONS, tight } from '@gonggokok/core';
import { articleRest, criteriaArticle, cutSpans } from '../src/domain/criteriaSpan.ts';
import { readCriteriaLines, withCriteriaLines } from '../src/adapters/criteriaLinesFile.ts';
import { criteriaInBody } from '../src/application/detailSections.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { detailBodyBlocks } from '../src/application/detailBody.ts';

const PAGE = '<article id="judging-criteria"><h3>Judging Criteria</h3><ul><li>Impact 60%</li><li>Style 40%</li></ul></article><p>Questions? Email</p>';

describe('SPEC §122', () => {
  it('AC-122-1 데브포스트는 묶음 끝까지, 뒤의 문의는 안 딸려 온다', () => {
    const text = criteriaArticle(PAGE)!.replace(/<[^>]*>/g, ' ');
    expect(articleRest('Impact 60% Sty…', text)).toBe('Impact 60% Style 40%');
    expect(articleRest('Impact 60% Style 40%', text)).toBeNull();
    expect(articleRest('Eligibility…', text)).toBeNull();
  });
  it('AC-122-1·2 짚은 자리는 원문 글자 그대로, 못 찾으면 싣지 않는다', () => {
    const t = 'Judged on: Idea 50%  Style 50%. Prizes ₹500 Round 2: Demo quality. Contact us';
    expect(cutSpans(t, [['Idea', 'Style 50%.'], ['Round 2', 'quality.']])?.map(p => p.prefix + p.text)).toEqual(['Idea 50% Style 50%.', '… Round 2: Demo quality.']);
    expect(cutSpans(t, [['Idea', 'Style 60%.']])).toBeNull();
    expect(cutSpans(t, [['Round 2', 'quality.'], ['Idea', 'Style 50%.']])).toBeNull();
  });
  it('AC-122-4 상세는 이은 글을 쓰고, 인용이 바뀌면 쓰지 않는다', () => {
    const table = { u: { q: 'Idea 50% Sty…', full: 'Idea 50% Style 50%', lines: ['Idea 50%', 'Style 50%'] } };
    const kit = withCriteriaLines({ criteriaQuote: 'Idea 50% Sty…', source: 'u' }, table);
    expect(kit.criteriaQuote).toBe('Idea 50% Style 50%');
    expect(detailBodyBlocks({ quote: null, kit })).toEqual([{ kind: 'criteria', lines: ['Idea 50%', 'Style 50%'] }]);
    expect(withCriteriaLines({ criteriaQuote: 'Idea 70%', source: 'u' }, table)).toEqual({ criteriaQuote: 'Idea 70%', source: 'u' });
  });
  it('본문에 둘째 라운드 기준만 있으면 심사 기준 칸을 숨기지 않는다', () => {
    const one = ['Prompt Quality', 'Creativity', 'Data Analysis'], two = ['Pitch Quality', 'Data-Backed Reasoning', 'Prompt Engineering', 'Business Potential', 'Responses to Judges'];
    expect(criteriaInBody([...one, ...two], ['## Judging Criteria', ...two])).toBe(false);
    expect(criteriaInBody(two, ['## Judging Criteria', ...two])).toBe(true);
  });
  it('투자 말 buy-and-hold만 내부 말에서 빠진다', () => {
    expect(findForbidden('passive buy-and-hold benchmark return, household')).toEqual([]);
    for (const t of ['hold', 'on hold', 'status: HOLD', 'buy-and-hold, then hold']) expect(findForbidden(t), t).toEqual(['hold']);
  });
  it('실린 줄은 이은 글과 글자가 같고 …로 끝나지 않는다', () => {
    const solid = (s: string) => tight(s).replace(/배점|Points/g, ''), all = Object.entries(readCriteriaLines());
    expect(all.filter(([, e]) => e.full).length).toBeGreaterThan(40);
    for (const [src, e] of all) { if (SITE_BUTTONS.test(e.q)) continue; expect(e.lines.at(-1), src).not.toMatch(/…$/); if (e.full) for (const l of e.lines) expect(solid(e.full), src).toContain(solid(l)); }
  });
});
it('AC-122-1 생략 표시', () => { for (const gap of ['', ' ', '   ', '■', '-', '다른 문단']) expect(cutSpans('앞 가' + gap + '나  다 뒤', [['가','가'],['나','나'],['다','다']])?.map(p => p.prefix + p.text)).toEqual(['가', gap.trim() ? '… 나' : '나', '다']); });
