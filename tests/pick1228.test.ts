// §103 고르는 칸은 모두 한 규칙(select.pick)
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.astro')).map((f) => [f, readFileSync(`src/${f}`, 'utf8')] as const);
const pick = readFileSync('src/components/PickStyle.astro', 'utf8');
describe('고르는 칸(§103)', () => {
  it('AC-103-1: 모든 select에 pick이 있다', () => {
    const tags = files.flatMap(([f, s]) => (s.match(/<select[^>]*>/g) ?? []).map((t) => `${f} ${t}`));
    expect(tags.length).toBeGreaterThanOrEqual(3);
    expect(tags.filter((t) => !/class="[^"]*\bpick\b/.test(t))).toEqual([]);
  });
  it('AC-103-1: 기본 모양 끄기와 화살표는 PickStyle 한 곳, select가 있는 파일은 그것을 싣고 Layout에는 없다', () => {
    expect(pick).toMatch(/select\.pick \{[^}]*appearance: none/);
    expect(pick.match(/--pick-arrow:/g)).toHaveLength(2);
    for (const [f, s] of files.filter(([, s]) => /<select/.test(s))) expect(s, f).toContain('<PickStyle />');
    expect(readFileSync('src/layouts/Layout.astro', 'utf8')).not.toContain('pick-arrow');
  });
  it('AC-103-2: 세 곳의 규칙이 화살표와 여백을 덮지 않는다', () => {
    for (const f of ['components/FindFilter.astro', 'components/SubscribeEntry.astro', 'pages/check.astro']) {
      const css = files.find(([n]) => n === f)![1].split('<style').slice(1).join('');
      const rules = [...css.matchAll(/([^{}]*\bselect\b[^{}]*)\{([^}]*)\}/g)].map((m) => m[2]);
      expect(rules.length).toBeGreaterThan(0);
      for (const r of rules) expect(r).not.toMatch(/(^|[\s;])(background|padding)\s*:/);
    }
  });
});
