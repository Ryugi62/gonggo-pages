import { describe, it, expect } from 'vitest';
import { allListings } from '../src/adapters/site/data.ts';
import kit from '../data/kit.json';
import { readFileSync } from 'node:fs';
import { buildDay } from '../src/infrastructure/config.ts';

// 12/08 미니앱 3회차 검수 막힘: 원문이 AI를 금지한 공고에 「AI 규정 없음」 배지 — 자료 입구가 core applyAiBan을 거친다(세 문 같은 판정)
describe('금지 원문이 있는 공고는 웹 전체에서 AI 사용 금지', () => {
  it('한국극작가협회 신춘문예(2027-fabe4dda)는 FORBIDDEN', () => {
    const l = allListings.find((x) => x.slug === '2027-fabe4dda');
    if (!l || (l.deadline && l.deadline < buildDay())) return;   // 마감 공고는 원문을 더 읽지 않아 판정이 비어도 화면·초안에 나가지 않는다
    expect(l.aiUse).toBe('FORBIDDEN');
  });
  it('상세 금지 배지 글자는 core aiBanLabel(세 문 같은 글자) — 문 쪽 「AI 초안 사용 불가」 0', () => {
    const src = readFileSync('src/pages/g/[slug].astro', 'utf8');
    expect(src).not.toContain('AI 초안 사용 불가');
    expect(src).toContain('aiBanLabel(kit?.aiBanQuote)');
  });
  it('kit에 금지 원문이 있는 공고는 하나도 빠짐없이 FORBIDDEN', () => {
    const ban = Object.entries(kit as Record<string, { aiBanQuote?: string | null }>).filter(([, v]) => v?.aiBanQuote).map(([s]) => s);
    const bad = allListings.filter((l) => ban.includes(l.slug) && l.aiUse !== 'FORBIDDEN').map((l) => l.slug);
    expect(ban.length).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });
});
