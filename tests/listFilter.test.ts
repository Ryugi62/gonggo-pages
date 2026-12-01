import { describe, it, expect } from 'vitest';
import { parseFilter, filterQuery, activeCount, matches, toggleTag } from '../src/domain/listFilter.ts';

// SPEC §43 AC-186~188
describe('§43 목록 필터 상태', () => {
  it('AC-186 주소 ↔ 상태 왕복', () => {
    expect(parseFilter('?t=college,youth&d=7')).toEqual({ tags: ['college', 'youth'], due: 7 });
    expect(parseFilter('?t=college')).toEqual({ tags: ['college'], due: null });
    expect(parseFilter('?d=5&t=<x>')).toEqual({ tags: [], due: null });
    expect(filterQuery({ tags: ['a', 'b'], due: 30 })).toBe('?t=a,b&d=30');
    expect(filterQuery({ tags: [], due: null })).toBe('');
    expect(activeCount({ tags: ['a', 'b'], due: 7 })).toBe(3);
  });
  it('AC-187 대상은 OR, 기간은 오늘~N일', () => {
    const f = { tags: ['college', 'youth'], due: 7 as const };
    expect(matches(f, ['youth'], '2026-12-05', '2026-12-01')).toBe(true);
    expect(matches(f, ['general'], '2026-12-05', '2026-12-01')).toBe(false);
    expect(matches(f, ['college'], '2026-12-20', '2026-12-01')).toBe(false);
    expect(matches(f, ['college'], null, '2026-12-01')).toBe(false);
    expect(matches({ tags: [], due: null }, [], null, '2026-12-01')).toBe(true);
  });
  it('AC-188 칩 = 켜고 끄기', () => {
    expect(toggleTag({ tags: ['a'], due: null }, 'b').tags).toEqual(['a', 'b']);
    expect(toggleTag({ tags: ['a', 'b'], due: null }, 'a').tags).toEqual(['b']);
  });
});
