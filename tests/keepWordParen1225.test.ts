// 12/25 검수 작은 것 — 폭 320·390에서 큰 제목이 「대학 / (원)생」으로 갈린다. 괄호가 낱말 가운데 든 꼴도 한 덩어리로 묶는다
import { describe, it, expect } from 'vitest';
import { keepParts } from '../src/domain/format.ts';

const kept = (s: string) => keepParts(s).filter((p) => p.keep && !p.inline).map((p) => p.text);
describe('괄호가 낱말 속에 든 꼴은 한 덩어리', () => {
  it('대학(원)생·기업(인)·청년참여자(팀)·(예비)마을기업', () => {
    expect(kept('제6회 전국 장애-비장애 대학(원)생 창업경진대회')).toEqual(['대학(원)생']);
    expect(kept('우수기업(인) 선정')).toEqual(['우수기업(인)']);
    expect(kept('2027년 (예비)마을기업 모집')).toEqual(['(예비)마을기업']);
    expect(kept('은평구(을) 청년')).toEqual(['은평구(을)']);
  });
  it('띄어 쓴 괄호, 긴 괄호, 날짜는 그대로', () => {
    expect(kept('공고 (서울) 모집')).toEqual([]);
    expect(kept('공고(산업통상부 소관)')).toEqual([]);
    expect(kept('접수 1월 3일(일) 17:00까지')).toEqual(['1월 3일(일)', '17:00까지']);
  });
  it('긴 낱말은 묶지 않아 폭 320에서 넘치지 않는다', () => {
    expect(kept('청년창업사관학교졸업기업(팀)')).toEqual([]);
  });
  it('글자는 하나도 안 바뀐다', () => {
    for (const s of ['대학(원)생', '(예비)마을기업과 25일(목)']) expect(keepParts(s).map((p) => p.text).join('')).toBe(s);
  });
});
