import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPrepFrame, NOT_IN_SOURCE, JUDGES_NOT_PUBLIC, type Listing } from '@gonggokok/core';
import { frameBoard, attachKit, kitFor } from '../src/application/frameBoard.ts';

// SPEC §52 빈칸 1 — 채점표가 준비 틀의 주인공(평가항목 인용 → 주최가 왜 여나 → 심사위원 → 채점표로 점검)
const L = (o: Partial<Listing> = {}): Listing => ({
  slug: 'a', name: 'AI 아이디어 공모전', category: '공모전', deadline: '2026-12-31', deadlineTime: null, rolling: false, url: 'https://ex.org/a',
  organizer: '창원시', prize: null, eligibilityQuote: null,
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null, ...o,
});
const KIT = { criteriaQuote: '창의성 30점, 실현 가능성 40점, 완성도 30점', purposeQuote: '시민 아이디어를 정책에 반영하기 위해 연다', judgesQuote: '김OO 교수 외 5인', source: 'https://ex.org/a#src' };

describe('frameBoard — 화면 줄', () => {
  it('원문 평가 문장이 항목으로 안 읽혀도 인용은 「원문 인용」으로 보인다(빈칸 1 — 원문 있으면 인용)', () => {
    const f = buildPrepFrame(L({ kit: { ...KIT, criteriaQuote: 'Innovation & Originality Does the project introduce a novel idea?' } }), '2026-12-02');
    const b = frameBoard(f, null);
    expect(b.criteria).toMatchObject({ badge: '원문 인용', quote: 'Innovation & Originality Does the project introduce a novel idea?', official: false });
    expect(b.criteria.sub).toMatch(/원문 평가 문장/);
  });
  it('원문 인용이 있으면 「원문 인용」 배지 + 인용문 + 출처 링크', () => {
    const f = buildPrepFrame(L({ kit: KIT }), '2026-12-02');
    const b = frameBoard(f, '창원시');
    expect(b.criteria).toMatchObject({ badge: '원문 인용', quote: KIT.criteriaQuote, sourceUrl: KIT.source, official: true });
    expect(b.purpose).toMatchObject({ badge: '원문 인용', text: KIT.purposeQuote, sourceUrl: KIT.source });
    expect(b.judges).toMatchObject({ badge: '원문 인용', text: KIT.judgesQuote });
  });
  it('인용이 없으면 평가항목은 「보통 보는 기준 · 공식 아님」, 목적은 「원문에 없음」+주최 이름, 심사위원은 「공개 안 됨」', () => {
    const b = frameBoard(buildPrepFrame(L(), '2026-12-02'), '창원시');
    expect(b.criteria).toMatchObject({ badge: '보통 보는 기준 · 공식 아님', quote: null, official: false });
    expect(b.purpose).toMatchObject({ badge: null, text: NOT_IN_SOURCE, organizer: '창원시' });
    expect(b.judges).toMatchObject({ badge: null, text: JUDGES_NOT_PUBLIC });
  });
  it('주최가 모르는 공고는 organizer null (이름을 지어내지 않는다)', () => {
    expect(frameBoard(buildPrepFrame(L(), '2026-12-02'), null).purpose.organizer).toBeNull();
  });
  it('채점표로 점검 항목이 비어 있지 않고 준비 틀 점검표와 따로 온다', () => {
    const f = buildPrepFrame(L({ kit: KIT }), '2026-12-02');
    const b = frameBoard(f, '창원시');
    expect(b.scorecard.length).toBeGreaterThanOrEqual(3);
    expect(b.scorecard).toEqual(f.scorecard);
  });
  it('인용은 지어내지 않는다 — kit에 없는 칸은 문장이 비어 있어도 만들지 않는다', () => {
    const b = frameBoard(buildPrepFrame(L({ kit: { ...KIT, purposeQuote: null, judgesQuote: null } }), '2026-12-02'), '창원시');
    expect(b.purpose.text).toBe(NOT_IN_SOURCE);
    expect(b.judges.text).toBe(JUDGES_NOT_PUBLIC);
  });
});

describe('attachKit — data/kit.json을 pool에 붙인다', () => {
  it('slug가 맞는 공고에만 붙고, 형식이 어긋난 항목은 무시', () => {
    const pool = [L({ slug: 'a' }), L({ slug: 'b' }), L({ slug: 'c' })];
    const out = attachKit(pool, { a: KIT, b: { criteriaQuote: 1 } as unknown as never, zzz: KIT });
    expect(out[0].kit?.criteriaQuote).toBe(KIT.criteriaQuote);
    expect(out[1].kit ?? null).toBeNull();
    expect(out[2].kit ?? null).toBeNull();
  });
  it('kitFor — 열린 공고 slug만, 인용이 하나라도 있는 것만 내보낸다', () => {
    const kit = { a: KIT, b: { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: 'x' }, old: KIT };
    expect(Object.keys(kitFor(kit, ['a', 'b']))).toEqual(['a']);
  });
  it('실제 data/kit.json은 형식이 맞고 인용마다 출처 주소가 있다', () => {
    const kit = JSON.parse(readFileSync('data/kit.json', 'utf8')) as Record<string, { source: string }>;
    const keys = Object.keys(kit);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(kit[k].source).toMatch(/^https?:\/\//);
    expect(Object.keys(kitFor(kit as never, keys)).length).toBeGreaterThan(0);
  });
});

describe('StartFrame 화면 소스 — 채점표 중심 순서', () => {
  const s = readFileSync('src/components/StartFrame.astro', 'utf8');
  const at = (id: string) => s.indexOf(`id="${id}"`);
  it('채점표(평가항목 인용·주최 목적·심사위원) → 채점표로 점검 → 항목별 증거 → 목차 → 제출 전 점검표', () => {
    const order = ['h-quote', 'h-purpose', 'h-judges', 'h-score', 'h-crit', 'h-outline', 'h-check'].map(at);
    expect(order.every((n) => n > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('준비 틀 아래 「수상했어요 — 후기 틀 만들기」 링크', () => {
    expect(s).toContain('수상했어요 — 후기 틀 만들기');
    expect(s).toContain('/start/review/');
  });
  it('대필 금지 문장은 그대로 하단 고정 바에', () => {
    expect(s).toContain('{NO_GHOSTWRITING}');
  });
  it('인용 출처 링크는 새 창 + noopener', () => {
    expect(s).toMatch(/id="kit-src"[^>]*rel="noopener/);
  });
});
