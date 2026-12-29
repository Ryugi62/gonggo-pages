import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// SPEC §29 AC-105 — 긴 공고 상세(4~5화면)에 「맨 위로」 버튼(토스 UX 브리프 1: 오른쪽 아래·위로 스크롤할 때 등장·접근성 라벨)
const slugs = readdirSync('dist/g').filter((s) => existsSync(`dist/g/${s}/index.html`));

describe('AC-105 맨 위로 — 세 문 공통 결정 A(12/08): 4화면 넘는 목록(홈·찾기·저장 목록)에만', () => {
  it('홈·찾기·내 정보는 aria-label="맨 위로" 버튼 1개, 처음엔 숨김, 인라인 스크립트로 위로 스크롤 때 등장', () => {
    for (const p of ['dist/index.html', 'dist/find/index.html', 'dist/me/index.html', 'dist/team/index.html']) {
      const h = readFileSync(p, 'utf8');
      const b = h.match(/<button\b[^>]*aria-label="맨 위로"[^>]*>/g) ?? [];
      expect(b.length, p).toBe(1);
      expect(b[0], p).toContain('hidden');
      expect(h, p).toContain('to-top');
    }
  });
  it('상세는 공고 내용이 실린 쪽(§66, 4화면을 넘는다)에만 숨긴 채 1개, 준비·맞는 대회·구독·후기에는 없다', () => {
    expect(slugs.length).toBeGreaterThan(0);
    let long = 0;
    for (const s of slugs) {
      const h = readFileSync(`dist/g/${s}/index.html`, 'utf8');
      const body = h.includes('class="body-lines"');
      expect((h.match(/<button\b[^>]*aria-label="맨 위로"[^>]*hidden/g) ?? []).length, s).toBe(body ? 1 : 0);
      if (body) long++;
    }
    expect(long).toBeGreaterThan(0);
    for (const p of ['dist/start/frame/index.html', 'dist/start/picks/index.html', 'dist/start/review/index.html', 'dist/start/subscribe/index.html']) expect(readFileSync(p, 'utf8'), p).not.toMatch(/aria-label="맨 위로"/);
  });
});
