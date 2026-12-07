// 서버 초안 입력의 「공식」 표시는 확신 관문을 통과한 것만 — 허위 「원문 순서」 표시 0 (2회차 판정 ⑦-a, 2026-12-07)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

type E = { source?: string; criteria: { name: string; weight: number | null }[]; l: { judging: string | null; kit: { criteriaQuote: string | null } | null } };
const all = JSON.parse(readFileSync('deploy/api/data/draft-input.json', 'utf8')) as Record<string, E>;
const official = Object.entries(all).filter(([, e]) => e.source === '공식');

describe('draft-input 공식 표시 확신 관문', () => {
  it('공식 표시 공고가 있다(전부 내려가지 않았다)', () => {
    expect(official.length).toBeGreaterThan(60);
  });
  it('비항목 낱말(Weighted·Round Details·Team Size)과 이름 중복이 없다', () => {
    for (const [slug, e] of official) {
      const names = e.criteria.map((c) => c.name.toLowerCase());
      expect(names, slug).not.toContain('weighted');
      expect(names, slug).not.toContain('round details');
      expect(names, slug).not.toContain('team size');
      expect(new Set(names).size, `${slug} 중복`).toBe(names.length);
    }
  });
  it('배점이 있는 공식 공고는 합이 100(가점 제외)이다', () => {
    for (const [slug, e] of official) {
      const ws = e.criteria.filter((c) => !/가점|감점|bonus/i.test(c.name)).map((c) => c.weight).filter((w): w is number => w != null);
      if (ws.length) expect(ws.reduce((a, b) => a + b, 0), slug).toBe(100);
    }
  });
  it('2회차 불일치 고정값: #10 Arthchakra·#11 Arbiter는 공식이 아니고 #6 LightHouse는 6항목', () => {
    expect(all['arthchakra-the-finance-event-of-xaviesta-5-0-5fc7f933'].source).toBe('분류 기본');
    expect(all['arbiter-hacks-v1-7990693d'].source).toBe('분류 기본');
    expect(all['lighthouse-hackathon-08fdfa79'].criteria.map((c) => c.name)).toEqual(['혁신성', '에이전트 능력·자율성', '기술 깊이', '실제 영향', '사용성', '발표']);
  });
});
