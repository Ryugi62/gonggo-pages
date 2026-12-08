import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

// SPEC §56 AC-56-4 — 빌드 산출물에도 게시 종료 공고 페이지 0(배포 직전 관문: deploy:aws가 test:dist를 돈다)
describe('AC-56 dist — 게시 종료 공고 페이지 0', () => {
  const tk = JSON.parse(readFileSync('data/takedown.json', 'utf8')) as { slug?: string }[];
  for (const t of tk.filter((x) => x.slug)) {
    it(`${t.slug} 상세·읽기·캘린더 없음`, () => {
      for (const p of [`dist/g/${t.slug}/index.html`, `dist/g/${t.slug}/read/index.html`, `dist/cal/g/${t.slug}.ics`]) expect(existsSync(p), p).toBe(false);
    });
  }
});
