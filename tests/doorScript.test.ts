import { describe, it, expect } from 'vitest';
import vm from 'node:vm';
import { doorScript } from '../src/application/doorScript.ts';
import { withBridgeSrc } from '../src/domain/bridge.ts';
import { classifyReferrer } from '../src/domain/visitor.ts';
import { prepFrameLink } from '../src/domain/tossLink.ts';

// SPEC §61 — /door.js(인라인 규칙)가 도메인 함수와 같은 결과를 낸다
function run(referrer: string, href: string, pathname = '/g/s1/') {
  let handler: (e: any) => void = () => {};
  const store: Record<string, string> = {};
  const beacons: string[] = [];
  const a = { _h: href, getAttribute() { return this._h; }, setAttribute(_: string, v: string) { this._h = v; } };
  const ctx: any = {
    URL, RegExp,
    sessionStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } },
    document: { referrer, cookie: '', querySelector: () => null, addEventListener: (_: string, f: any) => { handler = f; } },
    location: { hostname: 'gonggo.oaksoo.com', pathname, search: '' },
    navigator: { userAgent: 'iPhone Mobile' },
    window: { va: (_: string, o: { path: string }) => beacons.push(o.path) },
  };
  vm.runInNewContext(doorScript(), ctx);
  handler({ target: { closest: () => a } });
  return { href: a._h, beacons };
}

describe('doorScript', () => {
  const onelink = prepFrameLink('x-1', new Set(['x-1']));
  for (const ref of ['https://m.search.naver.com/', 'https://www.google.com/', 'https://chatgpt.com/', 'https://a.tistory.com/1', 'https://t.co/x', '']) {
    it(`referrer ${ref || '(없음)'} — 도메인과 같은 분류·링크`, () => {
      const ch = classifyReferrer(ref, 'gonggo.oaksoo.com')!;
      const r = run(ref, onelink);
      expect(r.href).toBe(withBridgeSrc(onelink, 'detail', ch));
      expect(r.beacons[0]).toContain(`src=${ch}`);
      expect(r.beacons[0]).toContain('page=detail');
    });
  }
  it('공식 단축 링크는 그대로', () => {
    const r = run('https://www.google.com/', 'https://minion.toss.im/L5iKJAEk');
    expect(r.href).toBe('https://minion.toss.im/L5iKJAEk');
  });
});
