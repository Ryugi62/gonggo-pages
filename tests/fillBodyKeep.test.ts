// SPEC §66 — 매일 회차가 열린 공고에 손으로 넣은 내용을 지우지 않는다. 12/24 장학재단·카드사·네이버 글 15쪽이 지워질 뻔했다(자동으로 못 읽는 사이트라 빠졌음)
import { describe, expect, it } from 'vitest';
import { keptBodies } from '../scripts/fill-body-lib.ts';
import { bodyHost } from '../src/domain/bodyExtract.ts';

const T = '2026-12-24', AGAIN = '2026-12-10';
const hand = 'https://www.kosaf.go.kr/ko/mkinfo.do?pg=X', auto = 'https://linkareer.com/activity/1';
const row = (url: string, lines: string[], at = '2026-12-01') => ({ url, lines, at });
const keep = (ls: { url: string; deadline: string | null }[], rows: ReturnType<typeof row>[]) =>
  keptBodies(ls, new Map(rows.map((r) => [r.url, r])), T, AGAIN).map((r) => r.url);

describe('keptBodies', () => {
  it('자동으로 못 읽는 사이트라도 열린 공고와 상시 공고의 내용은 남긴다', () => {
    expect(bodyHost(hand)).toBeNull();
    expect(keep([{ url: hand, deadline: '2026-12-31' }], [row(hand, ['가'])])).toEqual([hand]);
    expect(keep([{ url: hand, deadline: null }], [row(hand, ['가'])])).toEqual([hand]);
  });
  it('끝난 공고와 목록에 없는 공고의 내용은 지운다', () => {
    expect(keep([{ url: hand, deadline: '2026-12-23' }], [row(hand, ['가']), row(auto, ['나'])])).toEqual([]);
  });
  it('자동으로 읽는 사이트의 빈 행은 14일이 지나면 다시 본다', () => {
    const l = [{ url: auto, deadline: '2026-12-31' }];
    expect(keep(l, [row(auto, [])])).toEqual([]);
    expect(keep(l, [row(auto, [], '2026-12-20')])).toEqual([auto]);
  });
});
