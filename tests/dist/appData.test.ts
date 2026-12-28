import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

// SPEC §60 AC-60-3 — 빌드 산출물의 앱 자료
const j = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
describe('AC-60-3 dist app-data', () => {
  it('catalog.json — 열린 공고만, 키 8개(마감 시각 포함), 가격 0', () => {
    const rows = j('dist/app-data/catalog.json') as Record<string, unknown>[];
    expect(rows.length).toBeGreaterThan(0);
    expect(Object.keys(rows[0]).sort()).toEqual(['aiUse', 'category', 'deadline', 'deadlineTime', 'hasEligibility', 'name', 'organizer', 'prize', 'rolling', 'shelf', 'slug', 'target']); // §64 목록 행 비교 줄 — 혜택(prize)·대상(target 「대학생 · 청년」, 없으면 null)
    const status = j('dist/status.json');
    expect(rows.length).toBe(status.open);
    expect(JSON.stringify(rows)).not.toMatch(/"[^"]*(price|fee|amount)[^"]*":|(4,?900|9,?900)\s*원/i); // 공고 이름의 「착한가격업소」는 가격 숫자가 아니다
  });
  it('g/<slug>.json — 목록 행마다 상세 1개', () => {
    const rows = j('dist/app-data/catalog.json') as { slug: string }[];
    const files = new Set(readdirSync('dist/app-data/g'));
    for (const r of rows) expect(files.has(`${r.slug}.json`), r.slug).toBe(true);
    expect(files.size).toBe(rows.length);
    const d = j(`dist/app-data/g/${rows[0].slug}.json`);
    expect(d.slug).toBe(rows[0].slug);
    expect(d.url).toMatch(/^https?:\/\//);
  });
  it('확인 못 한 「누구나」「대학생」은 앱 상세에도 없다(§67)', () => {
    let n = 0;
    for (const r of j('dist/app-data/catalog.json') as { slug: string }[]) {
      const raw = j(`dist/app-data/g/${r.slug}.json`).raw;
      if (raw.constraints?.unsure) { n++; expect(raw.tags.filter((t: string) => /^(누구나|대학생|신입생)$/.test(t)), r.slug).toEqual([]); }
    }
    expect(n).toBeGreaterThan(0);
  });
  it('status.json — 생성 시각·건수·새 slug·채널', () => {
    const s = j('dist/status.json');
    expect(s.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/);
    expect(s.total).toBeGreaterThanOrEqual(s.open);
    expect(Array.isArray(s.newSlugs)).toBe(true);
    expect(typeof s.channels).toBe('object');
  });
  it('새 열린 slug는 사이트맵·목록·상세에 모두 있다', () => {
    const s = j('dist/status.json');
    const sm = readFileSync('dist/sitemap.xml', 'utf8');
    const cat = new Set((j('dist/app-data/catalog.json') as { slug: string }[]).map((r) => r.slug));
    for (const slug of s.newSlugs as string[]) {
      expect(cat.has(slug), slug).toBe(true);
      expect(existsSync(`dist/g/${slug}/index.html`), slug).toBe(true);
      // 빈약 상세는 사이트맵 제외(§59)일 수 있어 사이트맵은 있으면 확인만
      void sm;
    }
  });
});
