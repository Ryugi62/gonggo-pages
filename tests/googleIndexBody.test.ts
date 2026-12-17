import { describe, it, expect } from 'vitest';
import { uniqueBodyBlocks, uniqueBodyChars, uniqueRatio, fitBlocksToBudget } from '../src/domain/googleIndexBody.ts';

// SPEC §64 — 열린 상세의 고유 본문 블록(원문 요약 · 심사 기준 · 준비물). 도메인 순수 함수.
const source = '■ 공모 주제: 청소년이 바라본 우리 동네의 미래  ■ 심사 기준 - 주제 적합성 : 30점 - 독창성 : 70점  ■ 제출물: 영상 1편(3분 이내), 기획서 1부';

describe('AC-64-1 추출된 것만 블록으로, 요약 → 심사 기준 → 준비물 순서', () => {
  it('세 종류가 모두 있으면 세 블록이 정해진 순서로 나온다', () => {
    const b = uniqueBodyBlocks({ source, summary: ['청소년이 바라본 우리 동네의 미래'], criteria: ['주제 적합성', '독창성'], prep: ['영상 1편(3분 이내)', '기획서 1부'] });
    expect(b.map((x) => x.kind)).toEqual(['summary', 'criteria', 'prep']);
    expect(b[1].lines).toEqual(['주제 적합성', '독창성']);
  });
  it('한 종류만 있어도 그 블록만 나온다', () => {
    expect(uniqueBodyBlocks({ source, summary: [], criteria: [], prep: ['기획서 1부'] }).map((x) => x.kind)).toEqual(['prep']);
  });
});

describe('AC-64-2 추출 0이면 블록 0', () => {
  it('원문이 없거나 줄이 모두 비면 빈 배열', () => {
    expect(uniqueBodyBlocks({ source: null, summary: ['청소년이 바라본 우리 동네의 미래'], criteria: [], prep: [] })).toEqual([]);
    expect(uniqueBodyBlocks({ source, summary: ['  '], criteria: [], prep: [] })).toEqual([]);
  });
});

describe('AC-64-3 모든 문장은 원문 부분 문자열(정규화 후) — 생성 문장 0', () => {
  it('공백·전각 차이는 정규화로 받고, 원문에 없는 문장은 버린다', () => {
    const b = uniqueBodyBlocks({ source, summary: ['청소년이  바라본 우리 동네의 미래', '미래 세대를 위한 혁신적 제안'], criteria: ['주제 적합성', '사업성'], prep: ['영상 1편（3분 이내）'] });
    expect(b.find((x) => x.kind === 'summary')?.lines).toEqual(['청소년이  바라본 우리 동네의 미래']);
    expect(b.find((x) => x.kind === 'criteria')?.lines).toEqual(['주제 적합성']);
    expect(b.find((x) => x.kind === 'prep')?.lines).toEqual(['영상 1편（3분 이내）']);
  });
  it('같은 줄 중복은 한 번만', () => {
    const b = uniqueBodyBlocks({ source, summary: [], criteria: ['독창성', '독창성'], prep: [] });
    expect(b[0].lines).toEqual(['독창성']);
  });
});

describe('숫자 성공 조건 재료 — 고유 글자 수 · 공통 행 대비 비율', () => {
  it('글자 수는 블록 줄 길이 합, 비율은 고유/(고유+공통)', () => {
    const b = uniqueBodyBlocks({ source, summary: [], criteria: ['주제 적합성', '독창성'], prep: [] });
    expect(uniqueBodyChars(b)).toBe(9);
    expect(uniqueRatio(b, 9)).toBe(0.5);
    expect(uniqueRatio([], 0)).toBe(0);
  });
});

describe('상세 ≤40KB 예산 — 넘치면 뒤 블록의 뒤 줄부터 덜어 낸다', () => {
  it('예산 안이면 그대로, 모자라면 준비물 → 심사 기준 순으로 줄을 뺀다', () => {
    const b = uniqueBodyBlocks({ source, summary: ['청소년이 바라본 우리 동네의 미래'], criteria: ['주제 적합성', '독창성'], prep: ['영상 1편(3분 이내)', '기획서 1부'] });
    expect(fitBlocksToBudget(b, 10_000)).toEqual(b);
    const bytes = (s: string) => new TextEncoder().encode(s).length;
    const cut = fitBlocksToBudget(b, bytes('청소년이 바라본 우리 동네의 미래') + bytes('주제 적합성') + 2 * 24);
    expect(cut.map((x) => x.kind)).toEqual(['summary', 'criteria']);
    expect(cut[1].lines).toEqual(['주제 적합성']);
    expect(fitBlocksToBudget(b, 0)).toEqual([]);
  });
});
