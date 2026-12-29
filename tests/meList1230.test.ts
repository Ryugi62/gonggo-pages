// 내 공고 한 줄 목록(SPEC AC-내공고)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dropSaved, putBackSaved } from '../src/application/savedFlow.ts';

describe('AC-내공고-3 저장 해제와 되돌리기', () => {
  it('그 공고만 빠지고 되돌리면 원래 자리로 온다', () => {
    const { rest, at } = dropSaved(['a', 'b', 'c'], 'b');
    expect(rest).toEqual(['a', 'c']);
    expect(putBackSaved(rest, 'b', at)).toEqual(['a', 'b', 'c']);
  });
  it('그사이 다른 화면에서 저장하거나 지운 것을 덮지 않는다', () => {
    const { at } = dropSaved(['a', 'b', 'c'], 'c');
    expect(putBackSaved(['b', 'x'], 'c', at)).toEqual(['b', 'x', 'c']);
    expect(putBackSaved([], 'c', at)).toEqual(['c']);
    expect(putBackSaved(['c', 'a'], 'c', at)).toEqual(['c', 'a']);
  });
  it('저장에 없던 공고를 지워도 그대로다', () => {
    expect(dropSaved(['a'], 'z')).toEqual({ rest: ['a'], at: -1 });
  });
});

it('AC-내공고-1 옛 두 칸 틀이 남아 있지 않다', () => {
  expect(readFileSync('public/wide.css', 'utf8')).not.toContain('#saved');
  expect(readFileSync('src/components/MeScreen.astro', 'utf8')).toContain('id="mine"');
});
