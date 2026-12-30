import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
it('검색과 공유 설명에서 정리한 값을 인용으로 안내하지 않는다', () => {
  const pages = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter(p => p.endsWith('.html'));
  const bad: string[] = [];
  for (const p of pages) {
    const html = readFileSync('dist/' + p, 'utf8');
    const tags = (html.match(/<meta[^>]*>/gi) ?? []).filter(t => /(?:name|property)=.?(?:og:|twitter:)?description/i.test(t));
    if (['index.html','find/index.html'].includes(p)) {
      expect(tags.join('')).toContain('og:description');
      expect(tags.every(t => t.includes('상금을 한곳에 정리했어요'))).toBe(true);
    }
    if (!['clauses/ai/index.html','clauses/duplicate/index.html'].includes(p) && tags.some(t => /원문(?: 문장)? 그대로|원문 자격:|조항 원문 인용/.test(t))) bad.push(p);
  }
  expect(pages).toEqual(expect.arrayContaining(['index.html','find/index.html']));
  expect(bad).toEqual([]);
  expect(readFileSync('dist/llms.txt','utf8')).toContain('공고콕이 줄이거나 다듬은 값');
}, 120000);
