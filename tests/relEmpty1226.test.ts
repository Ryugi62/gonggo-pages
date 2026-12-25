// 12/26 — 비슷한 공고가 모두 오늘 마감이면 자정부터 다음 새로 짓기 전까지 줄이 다 숨어 제목만 남았다. 날 지남 스크립트의 빈 글(data-empty)을 같은 무리(rel)에 단다
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DAY_SCRIPT } from '../src/infrastructure/dayScript.ts';

const page = readFileSync(new URL('../src/pages/g/[slug].astro', import.meta.url), 'utf8');
describe('비슷한 공고 줄이 다 숨으면 없어요 글', () => {
  it('두 비슷한 공고 칸 모두 RelatedRows 뒤에 data-empty="rel" 글이 숨은 채 있다', () => {
    const n = (page.match(/<RelatedRows items=\{related\} group="rel" \/>\s*<p class="sub" data-empty="rel" hidden>지금 접수 중인 비슷한 대회가 없어요\.<\/p>/g) ?? []).length;
    expect(n).toBe(2);
  });
  it('날 지남 스크립트가 줄이 다 숨은 무리의 빈 글을 연다', () => {
    const rows = [{ attrs: { 'data-row-deadline': '2026-12-26', 'data-group': 'rel' } }].map((r) => ({ hidden: false, getAttribute: (k: string) => (r.attrs as any)[k] ?? null, hasAttribute: (k: string) => k in r.attrs, setAttribute() {}, removeAttribute() {} }));
    const empty = { hidden: true, getAttribute: (k: string) => (k === 'data-empty' ? 'rel' : null) };
    const doc = { querySelectorAll: (s: string) => ({ '[data-row-deadline]': rows, '[data-empty]': [empty] } as any)[s] ?? [] };
    const RealDate = Date; const t = RealDate.parse('2026-12-27T01:00:00+09:00');
    (globalThis as any).Date = class extends RealDate { constructor(...a: any[]) { super(...(a.length ? a : [t]) as []); } static now() { return t; } };
    try { new Function('document', DAY_SCRIPT)(doc); } finally { (globalThis as any).Date = RealDate; }
    expect(rows[0].hidden).toBe(true);
    expect(empty.hidden).toBe(false);
  });
});
