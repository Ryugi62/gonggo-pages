// SPEC §80 AC-80-6 — 괄호가 겹친 우리 메모를 떼면 「에 없음)」 토막이 남지 않는다 (#ded2)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPrepSources, dropMemo, keepPrep, type PrepSource } from '../src/application/prepSources.ts';

const made = (judging: string) => buildPrepSources([{ url: 'u', brief: { judging } }] as never, [{ url: 'u', slug: 's' }] as never).s?.judging ?? null;
describe('겹친 괄호의 메모', () => {
  it('장부에서 옮길 때 통째로 뗀다', () => {
    expect(made('게임 득점(스캐빈저: 1위 5점, 세부 못 읽음: 본문 요약(Read More 접힘)에 없음)')).toBe('게임 득점');
    expect(made('퀴즈 성적(배점 못 읽음)')).toBe('퀴즈 성적');
  });
  it('이미 남은 토막도 떼고 앞뒤 글은 그대로다', () => {
    expect(dropMemo('R1 15문항(문항당 45초), 위기 대응에 없음)')).toBe('R1 15문항(문항당 45초), 위기 대응');
    expect(dropMemo('온라인 예선 제출에 없음), 결선 현장 참가')).toBe('온라인 예선 제출, 결선 현장 참가');
    expect(keepPrep({ s: { judging: '퀴즈 성적에 없음)', deliverable: null } }, {}).s.judging).toBe('퀴즈 성적');
  });
  it('짝이 맞는 괄호는 건드리지 않는다', () => {
    for (const t of ['자격 확인(제한은 규정에 없음)', '선착순 50명(별도 심사 없음)', '기술성 40(필수), 가능성 30']) expect(dropMemo(t)).toBe(t);
  });
  it('실린 자료에 토막이 없다', () => {
    const left = Object.entries(JSON.parse(readFileSync('data/prep.json', 'utf8')) as Record<string, PrepSource>).filter(([, p]) => [p.judging, p.deliverable].some((v) => v && dropMemo(v) !== v && /에 없음\)/.test(v)));
    expect(left.map(([s]) => s)).toEqual([]);
  });
});
