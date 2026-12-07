import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// AI 초안 입력(scripts/export-draft-input.ts가 만든 deploy/api/data/draft-input.json) — 서버가 slug만 받고 프롬프트를 만들 재료
describe('draft-input.json', () => {
  const raw = readFileSync('deploy/api/data/draft-input.json', 'utf8');
  const all = JSON.parse(raw) as Record<string, { l: { name: string; aiUse: string }; criteria: { name: string }[] }>;
  it('열린 공고 100건 넘게, slug 꼴 안전, 금지 공고는 평가항목 0(서버가 생성 0)', () => {
    const entries = Object.entries(all);
    expect(entries.length).toBeGreaterThan(100);
    for (const [slug, e] of entries) {
      expect(slug).toMatch(/^[a-z0-9-]+$/);
      if (e.l.aiUse === 'FORBIDDEN') expect(e.criteria).toHaveLength(0);
    }
    expect(entries.filter(([, e]) => e.criteria.length).length).toBeGreaterThan(50);
  });
  it('키 꼴 문자열이 없다', () => {
    expect(raw).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
  });
});
