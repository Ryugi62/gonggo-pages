import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// 웹→앱 문 연결: 열린 공고 상세마다 토스 미니앱 링크(TossMiniappLink)가 정확히 1개 — 두 문 정책(공고콕 = 앱 문·웹 입구)
const URL_ = 'https://minion.toss.im/L5iKJAEk';
const slugs = readdirSync('dist/g').filter((f) => existsSync(`dist/g/${f}/index.html`));
const anchors = (h: string) => h.match(/<a\b[^>]*>/g)?.filter((a) => a.includes('data-intent="/intent/app-card"')) ?? []; // §55 7회차: 상세 문은 공고별(틀·상세·첫 화면) — 문 표식으로 센다

describe('공고 상세마다 앱 문 1개', () => {
  it('상세 전부에 링크 1개 · target=_blank · rel=noopener', () => {
    expect(slugs.length).toBeGreaterThan(100);
    const bad: string[] = [];
    for (const s of slugs) {
      const a = anchors(readFileSync(`dist/g/${s}/index.html`, 'utf8'));
      if (a.length !== 1 || !a[0].includes('target="_blank"') || !a[0].includes('rel="noopener"')) bad.push(`${s}:${a.length}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });
});
