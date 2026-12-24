// 12/24 r1 — BUSAN CONTENTS 주최가 영어 자판 글로 나오던 것(콘테스트코리아 원문이 그렇게 실음, 포스터는 교육부·부산광역시·한국연구재단 등)
import { describe, it, expect } from 'vitest';
import { undoTypedKorean } from '../src/domain/typedKorean.ts';
import { extractOrganizer } from '../src/domain/extract.ts';

describe('영어 자판으로 친 한글 주최', () => {
  it('한글로 되돌린다', () => {
    expect(undoTypedKorean('rydbrqn. qntksrhkddurtl, gksrnrdusrnwoeks dhl')).toBe('교육부, 부산광역시, 한국연구재단 외');
    expect(extractOrganizer('주최: rydbrqn. qntksrhkddurtl, gksrnrdusrnwoeks dhl', '')).toBe('교육부, 부산광역시, 한국연구재단 외');
  });
  it('영어 이름과 섞인 글은 그대로', () => {
    for (const s of ['fhfp', 'FHFP', 'Google Korea', 'Devpost', 'NASA and ESA', '한국 IT 진흥원', 'Samsung Electronics', 'dhl', 'K-Startup']) expect(undoTypedKorean(s)).toBe(s);
  });
});
