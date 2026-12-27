// §93 찾기 주소의 조건 — 사람이 조건을 바꾸면 주소에 남은 옛 조건을 뺀다
import { describe, it, expect } from 'vitest';
import { withoutFindQuery } from '../src/application/findFlow.ts';

describe('AC-93-1 주소에서 찾기 조건(q·c·s)만 뺀다', () => {
  it('조건만 있으면 빈 글', () => {
    expect(withoutFindQuery('?q=zzqqxx%EC%97%86%EB%8A%94%EB%A7%90')).toBe('');
    expect(withoutFindQuery('?q=a&c=support&s=late')).toBe('');
  });
  it('다른 값(유입 표시 등)은 순서까지 그대로 남는다', () => {
    expect(withoutFindQuery('?utm_source=blog&q=a&c=support&n=1')).toBe('?utm_source=blog&n=1');
  });
  it('뺄 것이 없으면 받은 글 그대로(주소를 건드리지 않는다)', () => {
    expect(withoutFindQuery('')).toBe('');
    expect(withoutFindQuery('?utm_term=%20a+b')).toBe('?utm_term=%20a+b');
  });
});

import { markFromFilter, takeFromFilter, FIND_FROM_FILTER_KEY } from '../src/application/findFlow.ts';
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };
describe('AC-93-3 필터에서 보기를 눌러 돌아온 때만 저장한 조건이 먼저', () => {
  it('표시는 한 번만 쓰이고 지워진다', () => {
    const s = mem(); markFromFilter(s, 1000);
    expect(takeFromFilter(s, 1500)).toBe(true);
    expect(s.m.has(FIND_FROM_FILTER_KEY)).toBe(false);
    expect(takeFromFilter(s, 1600)).toBe(false);
  });
  it('표시가 없으면(필터에서 뒤로만) 주소가 먼저', () => { expect(takeFromFilter(mem(), 0)).toBe(false); });
  it('30초 지난 표시는 버린다', () => { const s = mem(); markFromFilter(s, 0); expect(takeFromFilter(s, 30_000)).toBe(false); });
  it('저장소를 못 쓰면 주소가 먼저', () => {
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => {} };
    expect(() => markFromFilter(bad)).not.toThrow(); expect(takeFromFilter(bad)).toBe(false);
  });
});
