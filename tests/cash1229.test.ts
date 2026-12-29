// §127 상금을 고르면 상금 있는 대회부터 — 원문 상금이 pool.json을 거쳐 맞는 대회까지 간다(#8dba)
import { describe, expect, it } from 'vitest';
import { INTAKE_QUESTIONS, cashOf, intakeToConditions, recommend, type Situation, type Interest } from '@gonggokok/core';
import { decodePool } from '../src/application/startFlow.ts';
import { startPool } from '../src/adapters/site/startPool.ts';
import { today } from '../src/adapters/site/data.ts';
import { readCash } from '../src/adapters/cashStore.ts';

const pool = decodePool(startPool() as never);
const [S, I] = INTAKE_QUESTIONS;

describe('§127 상금', () => {
  it('AC-127-1 공모전과 해커톤만 원문에서 상금을 읽는다', () => {
    const bodies = new Map([['u', { url: 'u', lines: ['대상 300만 원(1명)'], at: '' }]]) as never;
    const got = readCash([{ slug: 'a', url: 'u', category: '공모전' }, { slug: 'b', url: 'u', category: '지원사업' }, { slug: 'c', url: 'x', category: '공모전' }], bodies);
    expect([...got]).toEqual([['a', { won: 3e6, kind: 'top' }]]);
    expect(pool.filter((l) => l.cash).length).toBeGreaterThan(30);
    expect(pool.filter((l) => l.cash && l.category !== '공모전' && l.category !== '해커톤')).toEqual([]);
  });
  it('AC-127-2 상금을 고른 답 25개 모두 1~3번이 상금 있는 공모전이나 해커톤', () => {
    for (const s of S.options) for (const i of I.options) {
      const rs = recommend(pool, intakeToConditions({ situation: s.value as Situation, interest: i.value as Interest, goal: 'prize' }), today);
      for (const r of rs) expect(['공모전', '해커톤'].includes(r.listing.category) && cashOf(r.listing) !== null, `${s.value} ${i.value} ${r.listing.name}`).toBe(true);
    }
  });
});
