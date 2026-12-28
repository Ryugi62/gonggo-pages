import { describe, it, expect } from 'vitest';
import { criteriaInBody } from '../../src/application/detailSections.ts';
import { readFileSync, readdirSync, statSync } from 'node:fs';

// SPEC §111 — 열린 공고마다 파일 하나, 글은 상세 쪽에 보이는 글과 같다
const j = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const squash = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, '').replace(/&amp;/g, '&').replace(/[\s\u2060]+/g, '');
describe('§111 dist app-data/body', () => {
  const rows = j('dist/app-data/catalog.json') as { slug: string }[];
  it('AC-111-1 열린 공고마다 하나', () => { const f = new Set(readdirSync('dist/app-data/body')); for (const r of rows) expect(f.has(`${r.slug}.json`), r.slug).toBe(true); });
  it('AC-111-4 하나가 40KB를 넘지 않는다', () => { for (const r of rows) expect(statSync(`dist/app-data/body/${r.slug}.json`).size, r.slug).toBeLessThan(40 * 1024); });
  it('AC-111-3 파일의 글이 상세 쪽에 모두 있다', () => {
    const miss: string[] = [];
    for (const r of rows) {
      const d = j(`dist/app-data/body/${r.slug}.json`), page = squash(readFileSync(`dist/g/${r.slug}/index.html`, 'utf8').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ''));
      // 정리한 글의 참가 대상은 위 자격과 겹쳐 빼고, 낼 것은 제출물 원문이 없을 때만 보인다. 심사 기준은 본문에 있으면 한 번만(§112)
      if (d.facts) d.facts = d.prep ? [d.facts[2]] : d.facts.slice(1);
      if (d.criteria && criteriaInBody(d.criteria, [...(d.lead ?? []), ...(d.rest ?? [])])) delete d.criteria;
      for (const k of ['lead', 'rest', 'summary', 'criteria', 'prep', 'facts']) for (const t of d[k] ?? []) if (!page.includes(squash(t.replace(/^## /, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')))) miss.push(`${r.slug} ${k} ${t.slice(0, 60)}`);
    }
    expect(miss).toEqual([]);
  });
});
