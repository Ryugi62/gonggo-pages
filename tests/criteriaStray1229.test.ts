// SPEC §121 — 상세의 심사 기준에 주소, 문의 같은 딴 글이 없다
import { describe, expect, it } from 'vitest';
import { detailBodyBlocks } from '../src/application/detailBody.ts';
import { criteriaOnly } from '@gonggokok/core';
import { readCriteriaLines } from '../src/adapters/criteriaLinesFile.ts';

const rows = 'Problem 60% Solution 40% Total 100%', q = `${rows} University Address: Avantika University, Lekoda, Ujjain – 456006, MP, India. See you at VBT!`;
const criteria = (kit: object, prep = {}) => detailBodyBlocks({ quote: null, kit, prep }).find((b) => b.kind === 'criteria')?.lines;

describe('SPEC §121', () => {
  it('AC-121-1 주소는 빼고 나눈 줄은 그대로 쓴다', () => {
    expect(criteria({ criteriaQuote: q, criteriaLines: ['Problem · 60%', 'Solution · 40%', 'Total · 100%'] })).toEqual(['Problem · 60%', 'Solution · 40%', 'Total · 100%']);
    expect(criteria({ criteriaQuote: q })?.join(' ')).not.toMatch(/Avantika/);
  });
  it('AC-121-3 참가 자격만 적힌 칸은 심사 기준으로 보이지 않는다', () => {
    expect(criteria({}, { judging: 'Eligibility Criteria Open to college and university students.' })).toBeUndefined();
  });
  it('AC-121-7 심사위원 이름은 심사 기준 칸에 없고, 이름뿐이면 칸도 없다', () => {
    const judgesQuote = 'Anudeep Bonagiri Co-Founder & CEO, Cruze';
    expect(criteria({ criteriaQuote: rows, judgesQuote })?.join(' ')).toBe(rows);
    expect(criteria({ criteriaQuote: null, judgesQuote })).toBeUndefined();
  });
  it('실린 나눈 줄에는 뺀 글이 없다', () => {
    const solid = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '').replace(/배점|Points/g, '');
    for (const { q, full, lines } of Object.values(readCriteriaLines())) { const raw = full ?? q; if (full) expect(criteriaOnly(full)).toBe(full); const kept = criteriaOnly(raw); if (kept !== raw) for (const l of lines) expect(solid(kept)).toContain(solid(l)); }
  });
});
import { readFileSync } from "node:fs";
it("AC-121-8 IN:SENSE 주최 기준 다섯 개와 개별 출처", () => {
  const k = JSON.parse(readFileSync("data/kit.json", "utf8"))["in-sense-design-award-2027-1-31-21166c52"];
  if (!k) return;
  expect(k.criteriaQuote).not.toContain("공식 홈페이지");
  expect(k.from?.criteriaQuote).toBe("https://insensedesign.com/award");
  expect(k.source).toContain("contest_pk=113717");
  for (const label of ["Sensory Experience", "Idea & Innovation", "Human Relevance", "Design Quality & Execution", "Impact & Potential"]) expect(k.criteriaQuote).toContain(label);
});
