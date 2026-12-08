// io-202612071930: 빌드 교차 확인이 라이브 초안 서버와 같은 Gemini 키를 상한 없이 써서 하루 한도를 먼저 소진 →
// 라이브 /api/team/draft가 llm_error(12/08 13:20 실측). 빌드 호출에 회당 상한 — 넘으면 부르지 않고 옛 결과를 유지(다음 빌드가 이어서).
import { describe, expect, it } from 'vitest';
import { verifyAll, BUILD_CALL_CAP, type Candidate, type VerifiedFile } from '../scripts/criteria-verify-lib.ts';

const TEXT = (i: number) => `Judging Criteria Impact (30) Creativity (30) Execution (40) #${i}`;
const cand = (i: number): Candidate => ({ slug: `s${i}`, text: TEXT(i), rules: [[{ name: 'Impact', weight: null }, { name: 'Creativity', weight: null }, { name: 'Execution', weight: null }]] });

describe('빌드 호출 상한', () => {
  it('상한을 넘으면 더 부르지 않고, 남은 공고는 call_cap으로 남긴다(실패 아님)', async () => {
    let n = 0;
    const extract = async () => { n++; return ['Impact', 'Creativity', 'Execution']; };
    const r = await verifyAll(Array.from({ length: 10 }, (_, i) => cand(i)), {}, extract, 2, 3);
    expect(n).toBe(3);
    expect(r.calls).toBe(3);
    expect(r.failed).toBe(0);
    expect(Object.values(r.file).filter((e) => e.reasons.includes('call_cap')).length).toBe(7);
  });

  it('상한에 걸린 공고에 옛 결과가 있으면 옛 결과를 그대로 둔다', async () => {
    const extract = async () => ['Impact', 'Creativity', 'Execution'];
    const first = await verifyAll([cand(0)], {}, extract);
    const prev: VerifiedFile = { s1: { ...first.file.s0 } };
    const r = await verifyAll([cand(1)], prev, async () => null, 1, 0);
    expect(r.file.s1).toEqual(prev.s1);
  });

  it('기본 상한은 라이브 몫을 남기는 작은 수(≤150)', () => {
    expect(BUILD_CALL_CAP).toBeGreaterThan(0);
    expect(BUILD_CALL_CAP).toBeLessThanOrEqual(150);
  });
});
