// SPEC §124 — 인용마다 그 글이 실제로 있는 쪽을 출처로 연다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPrepFrame, parseKit } from '@gonggokok/core';
import { foldMoved } from '../src/application/mergeSame.ts';
import { frameBoard } from '../src/application/frameBoard.ts';
import { withCriteriaLines } from '../src/adapters/criteriaLinesFile.ts';

const moved = { a: { to: 'n', url: 'https://a.kr' }, b: { to: 'n', url: 'https://b.kr' } };
const none = { criteriaQuote: null, purposeQuote: null, judgesQuote: null };
const fold = (o: Record<string, object>) => foldMoved(o, moved).n as Record<string, unknown>;

describe('SPEC §124', () => {
  it('AC-124-1 합치며 채운 칸은 그 글이 있던 쪽 주소를 달고, source는 그대로다', () => {
    const n = fold({ n: { ...none, purposeQuote: '목적', source: 'https://n.kr' }, a: { ...none, criteriaQuote: '기준', purposeQuote: '딴 목적', source: 'https://a.kr' }, b: { ...none, judgesQuote: '심사위원', source: 'https://b.kr' } });
    expect(n).toMatchObject({ source: 'https://n.kr', criteriaQuote: '기준', purposeQuote: '목적', from: { criteriaQuote: 'https://a.kr', judgesQuote: 'https://b.kr' } });
    expect(Object.keys(n.from as object)).toHaveLength(2);
  });
  it('AC-124-1 확인된 기준으로 바꿔 끼우면 출처도 바뀐다', () => {
    const v = { agree: true, items: [] };
    expect(fold({ n: { ...none, criteriaQuote: '옛', source: 'https://n.kr' }, a: { ...none, criteriaQuote: '새', criteriaVerified: v, source: 'https://a.kr' } }).from).toEqual({ criteriaQuote: 'https://a.kr' });
  });
  it('AC-124-1 다시 합쳐도 앞서 적은 출처가 남고, 옮긴 칸이 없으면 from을 만들지 않는다', () => {
    const n = { ...none, criteriaQuote: '기준', source: 'https://n.kr', from: { criteriaQuote: 'https://z.kr' } };
    expect(fold({ n, a: { ...none, criteriaQuote: '딴', source: 'https://a.kr' } }).from).toEqual({ criteriaQuote: 'https://z.kr' });
    expect(fold({ n: { ...none, criteriaQuote: '기준', source: 'https://n.kr' }, a: { ...none, criteriaQuote: '딴', source: 'https://a.kr' } })).not.toHaveProperty('from');
  });
  it('AC-124-2 준비 화면은 칸마다 자기 출처를 연다', () => {
    const kit = parseKit({ source: 'https://n.kr/1', criteriaQuote: '창의성 50점, 완성도 50점', purposeQuote: '지역 문화를 널리 알리기 위하여 개최합니다.', judgesQuote: '심사위원장 홍길동 감독', from: { criteriaQuote: 'https://a.kr/1', purposeQuote: 'https://b.kr/1' } });
    const b = frameBoard(buildPrepFrame({ slug: 's', name: '영상 공모전', category: '공모전', url: 'https://n.kr/1', clauses: [], tags: [], kit } as never, '2026-12-29'), null);
    expect([b.criteria.sourceUrl, b.purpose.sourceUrl, b.judges.sourceUrl]).toEqual(['https://a.kr/1', 'https://b.kr/1', 'https://n.kr/1']);
  });
  it('AC-124-3 끝까지 이은 심사 기준은 source 원문에서 자른 글이라 source를 연다', () => {
    const kit = { criteriaQuote: '기준…', source: 'u', from: { criteriaQuote: 'x', purposeQuote: 'y' } };
    expect(withCriteriaLines(kit, { u: { q: '기준…', full: '기준 끝', lines: ['기준 끝'] } }).from).toEqual({ purposeQuote: 'y' });
    expect(withCriteriaLines(kit, { u: { q: '기준…', lines: ['기준'] } }).from).toEqual(kit.from);
  });
  it('AC-124-4 일곱 공고의 자료에 옮긴 출처가 있고 목록 주소는 그대로다', () => {
    const kit = JSON.parse(readFileSync('data/kit.json', 'utf8'));
    const want: Record<string, string> = { '1-ai-cm-sns-d22c842a': 'ix=112755', 'ai-a406516d': 'activity/371109', 'g-85919a10': 'contest_pk=112759', '2026-2027-13ff6c47': 'str_no=202612020030', '1-9d9ea7f9': 'contest_pk=113659', '1-ai-667eaca1': 'contest/546149' };
    for (const [s, u] of Object.entries(want)) if (kit[s]) { expect(kit[s].from?.criteriaQuote, s).toContain(u); expect(kit[s].source, s).not.toContain(u); }
  });
});
