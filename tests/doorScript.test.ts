import { describe, it, expect } from 'vitest';
import vm from 'node:vm';
import { doorScript } from '../src/application/doorScript.ts';

describe('/door.js — 깨진 그림 표시와 맨 위로만', () => {
  it('토스 주소·앱 문 기록을 싣지 않는다', () => {
    expect(doorScript()).not.toMatch(/toss|intent\/app-card|onelink/i);
  });
  it('이미 깨진 그림과 나중에 깨진 그림에 표식을 단다', () => {
    const img = (w: number) => { const a: Record<string, string> = { src: '/x.png' }; return { tagName: 'IMG', complete: true, naturalWidth: w, a, getAttribute: (k: string) => a[k] ?? null, setAttribute: (k: string, v: string) => { a[k] = v; } }; };
    const [bad, good] = [img(0), img(10)]; let onErr: (e: unknown) => void = () => {};
    vm.runInNewContext(doorScript(), { document: { images: [bad, good], addEventListener: (_: string, f: typeof onErr) => { onErr = f; }, querySelector: () => null }, addEventListener() {}, Date, window: {} });
    expect([bad.a['data-broken'], good.a['data-broken']]).toEqual(['1', undefined]);
    onErr({ target: good }); expect(good.a['data-broken']).toBe('1');
  });
});
