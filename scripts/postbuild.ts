// 빌드 산출물 측정: HTML 수·sitemap URL 수·가장 큰 상세 페이지 크기
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dropUnusedCss } from '../src/application/pageCss.ts';
import { PAGE_MAX, trimPage } from '../src/application/detailBody.ts';

function walk(d: string): string[] {
  return readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const html = walk('dist').filter((f) => f.endsWith('.html'));
const detail = html.filter((f) => f.startsWith('dist/g/'));
const scripts = walk('dist').filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('\n');
const over = { css: 0, body: 0 };
for (const f of detail) if (statSync(f).size > PAGE_MAX) { // §66 안 쓰는 스타일부터, 그래도 넘치면 공고 내용의 뒤 묶음
  const slim = dropUnusedCss(readFileSync(f, 'utf8'), scripts), out = trimPage(slim);
  over.css++; if (out !== slim) over.body++;
  writeFileSync(f, out);
}
console.log(`40KB를 넘어 스타일을 던 상세 ${over.css} · 공고 내용까지 던 상세 ${over.body}`);
const sizes = detail.map((f) => statSync(f).size).sort((a, b) => a - b);
const sitemapUrls = (readFileSync('dist/sitemap.xml', 'utf8').match(/<loc>/g) ?? []).length;
console.log(`pages: html ${html.length} (상세 ${detail.length}) · sitemap URL ${sitemapUrls}`);
console.log(`상세 HTML 크기: 중앙 ${(sizes[sizes.length >> 1] / 1024).toFixed(1)}KB · 최대 ${(sizes.at(-1)! / 1024).toFixed(1)}KB`);
