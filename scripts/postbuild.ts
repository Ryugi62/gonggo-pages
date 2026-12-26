// 빌드 산출물 측정: HTML 수·sitemap URL 수·가장 큰 상세 페이지 크기
import { createHash } from 'node:crypto';
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dropUnusedCss } from '../src/application/pageCss.ts';
import { PAGE_MAX, hoistScript, trimPage } from '../src/application/detailBody.ts';

function walk(d: string): string[] {
  return readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const html = walk('dist').filter((f) => f.endsWith('.html'));
const detail = html.filter((f) => f.startsWith('dist/g/'));
const scripts = walk('dist').filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('\n');
const over = { css: 0, js: 0, body: 0 };
const put = (js: string): string => { // 이름에 글의 지문을 넣어, 글이 바뀌면 주소도 바뀐다
  const src = `/_astro/page.${createHash('sha256').update(js).digest('hex').slice(0, 10)}.js`;
  writeFileSync(join('dist', src), js);
  return src;
};
for (const f of detail) if (statSync(f).size > PAGE_MAX) { // §66 안 쓰는 스타일부터, 다음은 똑같이 박힌 스크립트를 파일로(12/26), 그래도 넘치면 공고 내용의 뒤 묶음
  const slim = dropUnusedCss(readFileSync(f, 'utf8'), scripts), light = hoistScript(slim, put), out = trimPage(light);
  over.css++; if (light !== slim) over.js++; if (out !== light) over.body++;
  writeFileSync(f, out);
}
console.log(`40KB를 넘어 스타일을 던 상세 ${over.css} · 스크립트를 뺀 상세 ${over.js} · 공고 내용까지 던 상세 ${over.body}`);
const sizes = detail.map((f) => statSync(f).size).sort((a, b) => a - b);
const sitemapUrls = (readFileSync('dist/sitemap.xml', 'utf8').match(/<loc>/g) ?? []).length;
console.log(`pages: html ${html.length} (상세 ${detail.length}) · sitemap URL ${sitemapUrls}`);
console.log(`상세 HTML 크기: 중앙 ${(sizes[sizes.length >> 1] / 1024).toFixed(1)}KB · 최대 ${(sizes.at(-1)! / 1024).toFixed(1)}KB`);
