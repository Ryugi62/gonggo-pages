import { supplyFloor } from '../_supplyFloor.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// 해외 필터 산출물: 분류 목록·필터 화면에 「해외」 칩, 행에 data-tags, 태그 근거는 상세에서만(원문 인용)
const cats = ['contest', 'hackathon', 'activity', 'support', 'scholarship'].filter((c) => existsSync(`dist/c/${c}/index.html`));
describe('해외 필터 산출물', () => {
  it('어느 분류 목록에든 해외 칩이 있으면 필터 화면에도 해외 칩과 같은 slug가 있다', () => {
    let seen = 0;
    for (const c of cats) {
      const list = readFileSync(`dist/c/${c}/index.html`, 'utf8');
      const flt = readFileSync(`dist/c/${c}/filter/index.html`, 'utf8');
      if (/data-slug="abroad"/.test(list)) {
        seen++;
        expect(flt, c).toContain('data-opt-tag="abroad"');
        expect(list, c).toMatch(/data-tags="[^"]*해외/);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
  it('필터 화면 해외 칩은 3종 이내, 이름은 고정 문안', () => {
    const names = new Set<string>();
    for (const c of cats) {
      const flt = readFileSync(`dist/c/${c}/filter/index.html`, 'utf8');
      for (const m of flt.matchAll(/data-opt-tag="(abroad|exchange|abroad-job)"[^>]*>([^<]+)</g)) names.add(m[2]);
    }
    for (const n of names) expect(['해외', '교환학생에 좋아요', '해외취업에 좋아요']).toContain(n);
    expect(names.has('해외')).toBe(true);
  });
  it('상세의 해외 태그 근거는 공고에 있는 낱말 인용', () => {
    let n = 0;
    for (const s of readdirSync('dist/g')) {
      const p = `dist/g/${s}/index.html`;
      if (!existsSync(p)) continue;
      const h = readFileSync(p, 'utf8');
      const m = h.match(/id="ab-h"[\s\S]*?<\/section>/);
      if (!m) continue;
      n++;
      const w = m[0].match(/「([^」]+)」가 원문에 있어요/);
      expect(w, s).toBeTruthy();
    }
    supplyFloor('해외 참가 안내가 있는 상세', n, 1);
  });
});
