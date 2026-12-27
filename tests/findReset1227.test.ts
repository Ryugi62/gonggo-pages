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
