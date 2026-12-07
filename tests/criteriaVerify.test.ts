// 평가항목 교차 확인 빌드 — LLM 추출(가짜 함수) → core 대조 → 결과 파일·kit 합치기. 호출 수·캐시·실패 처리.
import { describe, expect, it } from 'vitest';
import { verifyAll, mergeVerifiedIntoKit, parseGeminiNames, type Candidate, type VerifiedFile } from '../scripts/criteria-verify-lib.ts';

const TEXT = 'Judging Criteria Impact (30) Creativity (30) Execution (40) Prizes: none';
const rule = (...names: string[]) => names.map((name, i) => ({ name, weight: null, pos: i }));
const cand = (slug: string, text: string | null, r: ReturnType<typeof rule> | null, ...more: ReturnType<typeof rule>[]): Candidate => ({ slug, text, rules: [...(r ? [r] : []), ...more].map((x) => x.map(({ name, weight }) => ({ name, weight }))) });

describe('verifyAll', () => {
  it('규칙과 추출이 같으면 agree, 다르면 아니다 — 호출은 공고당 1회', async () => {
    let calls = 0;
    const extract = async () => { calls++; return ['Impact', 'Creativity', 'Execution']; };
    const { file, calls: n } = await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity', 'Execution')), cand('b', TEXT, rule('Impact', 'Design'))], {}, extract);
    expect(n).toBe(2);
    expect(calls).toBe(2);
    expect(file.a.verified).toEqual({ agree: true, items: [{ name: 'Impact', weight: null }, { name: 'Creativity', weight: null }, { name: 'Execution', weight: null }] });
    expect(file.b.verified).toEqual({ agree: false, items: [] });
  });
  it('규칙이 한국어 요약이면 원문 이름 정본(core e85e360) — 다른 규칙 후보가 그대로 맞으면 그쪽이 먼저', async () => {
    const extract = async () => ['Impact', 'Creativity', 'Execution'];
    const { file } = await verifyAll([cand('k', TEXT, rule('영향력', '창의성', '실행'))], {}, extract);
    expect(file.k.verified).toEqual({ agree: true, items: [{ name: 'Impact', weight: null }, { name: 'Creativity', weight: null }, { name: 'Execution', weight: null }] });
    const both = await verifyAll([cand('m', TEXT, rule('영향력', '창의성', '실행'), [{ name: 'Impact', weight: 30, pos: 0 }, { name: 'Creativity', weight: 30, pos: 1 }, { name: 'Execution', weight: 40, pos: 2 }])], {}, extract);
    expect(both.file.m.verified.items.map((x) => x.weight)).toEqual([30, 30, 40]);
    expect(both.file.m.rule).toEqual(['Impact', 'Creativity', 'Execution']);
  });
  it('원문이 같으면 캐시로 다시 안 부르고, 원문이 바뀌면 다시 부른다', async () => {
    let calls = 0;
    const extract = async () => { calls++; return ['Impact', 'Creativity', 'Execution']; };
    const first = await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity', 'Execution'))], {}, extract);
    const again = await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity', 'Execution'))], first.file, extract);
    expect(again.calls).toBe(0);
    expect(again.file.a.verified.agree).toBe(true);
    const changed = await verifyAll([cand('a', `${TEXT} 개정`, rule('Impact', 'Creativity', 'Execution'))], first.file, extract);
    expect(changed.calls).toBe(1);
    expect(calls).toBe(2);
  });
  it('캐시에 빈 답([])만 있으면 믿지 않고 다시 묻는다(모델이 가끔 빈 답을 낸다)', async () => {
    let calls = 0;
    const first = await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity'))], {}, async () => [] as string[]);
    const again = await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity'))], first.file, async () => { calls++; return ['Impact', 'Creativity']; });
    expect(calls).toBe(1);
    expect(again.file.a.agree).toBe(true);
  });
  it('캐시 뒤 규칙 판독이 바뀌면 호출 없이 다시 대조한다', async () => {
    const extract = async () => ['Impact', 'Creativity', 'Execution'];
    const first = await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity'))], {}, extract);
    expect(first.file.a.verified.agree).toBe(false);
    const again = await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity', 'Execution'))], first.file, async () => { throw new Error('호출하면 안 돼요'); });
    expect(again.calls).toBe(0);
    expect(again.file.a.verified.agree).toBe(true);
  });
  it('규칙 판독 후보가 둘(한국어 요약·영어 인용)이면 추출과 같은 쪽으로 확인하고, 그 쪽 이름을 싣는다', async () => {
    const { file } = await verifyAll([cand('a', TEXT, rule('영향', '창의', '실행'), rule('Impact', 'Creativity', 'Execution'))], {}, async () => ['Impact', 'Creativity', 'Execution']);
    expect(file.a.agree).toBe(true);
    expect(file.a.verified.items.map((i) => i.name)).toEqual(['Impact', 'Creativity', 'Execution']);
    expect(file.a.rule).toEqual(['Impact', 'Creativity', 'Execution']);
  });
  it('추출이 원문에 없는 이름을 내면 agree=false(이름 지어내기 거절)', async () => {
    const { file } = await verifyAll([cand('a', TEXT, rule('Impact', 'Novelty'))], {}, async () => ['Impact', 'Novelty']);
    expect(file.a.verified).toEqual({ agree: false, items: [] });
    expect(file.a.reasons).toContain('not_in_original');
  });
  it('호출 실패면 agree=false이고 캐시에 남기지 않아 다음에 다시 부른다', async () => {
    const f1 = await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity'))], {}, async () => null);
    expect(f1.file.a.verified.agree).toBe(false);
    expect(f1.file.a.reasons).toContain('llm_failed');
    expect(f1.failed).toBe(1);
    let calls = 0;
    await verifyAll([cand('a', TEXT, rule('Impact', 'Creativity'))], f1.file, async () => { calls++; return ['Impact', 'Creativity']; });
    expect(calls).toBe(1);
  });
  it('규칙 판독이 없거나 원문 전문이 없으면 부르지 않고 agree=false', async () => {
    let calls = 0;
    const extract = async () => { calls++; return []; };
    const { file } = await verifyAll([cand('a', TEXT, null), cand('b', null, rule('Impact', 'Creativity'))], {}, extract);
    expect(calls).toBe(0);
    expect(file.a.reasons).toContain('no_rule');
    expect(file.b.reasons).toContain('no_original');
    expect(file.a.verified.agree).toBe(false);
    expect(file.b.verified.agree).toBe(false);
  });
});

describe('parseGeminiNames', () => {
  it('JSON 배열만 읽고 나머지는 null', () => {
    expect(parseGeminiNames('["A","B"]')).toEqual(['A', 'B']);
    expect(parseGeminiNames('```json\n["A"]\n```')).toEqual(['A']);
    expect(parseGeminiNames('{"a":1}')).toBeNull();
    expect(parseGeminiNames('말')).toBeNull();
    expect(parseGeminiNames('[1,2]')).toBeNull();
  });
});

describe('mergeVerifiedIntoKit', () => {
  const v = (agree: boolean): VerifiedFile[string] => ({ h: 'x', raw: [], items: [], reasons: [], rule: [], agree, verified: agree ? { agree, items: [{ name: 'A', weight: null }, { name: 'B', weight: null }] } : { agree, items: [] } });
  it('kit 칸에 criteriaVerified를 붙이고, 칸이 없는 공고는 인용 없는 칸을 만들며, 옛 값은 걷는다', () => {
    const kit = { a: { criteriaQuote: 'q', purposeQuote: null, judgesQuote: null, source: 'u' }, old: { criteriaQuote: 'q', purposeQuote: null, judgesQuote: null, source: 'u', criteriaVerified: { agree: true, items: [] } } };
    const out = mergeVerifiedIntoKit(kit, { a: v(true), n: v(false) }, { n: 'https://n.example/1' });
    expect(out.a.criteriaVerified?.agree).toBe(true);
    expect(out.a.criteriaQuote).toBe('q');
    expect(out.n).toEqual({ criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: 'https://n.example/1', criteriaVerified: { agree: false, items: [] } });
    expect(out.old.criteriaVerified).toBeUndefined();
  });
  // 12/07: 하루 한도로 대조 못 한 새 후보 3건이 규칙만으로 「공식」이 됐다(officialSync 불변식 위반) → 대조 대기 후보는 공식 아님으로 싣는다
  it('대조 대기(pending) 후보는 결과가 없어도 criteriaVerified=불일치로 — 확인 없이 공식이 되는 길 0', () => {
    const kit = { p: { criteriaQuote: 'q', purposeQuote: null, judgesQuote: null, source: 'u' } };
    const out = mergeVerifiedIntoKit(kit, { a: v(true) }, { q: 'https://q.example' }, ['p', 'q', 'a']);
    expect(out.p.criteriaVerified).toEqual({ agree: false, items: [] });
    expect(out.p.criteriaQuote).toBe('q');
    expect(out.q.criteriaVerified).toEqual({ agree: false, items: [] });
    expect(out.a.criteriaVerified?.agree).toBe(true, '결과가 있는 후보는 결과 그대로');
  });
});

// 모델 대체 사슬 — 서버(deploy/api/src/draft.mjs)와 같은 순서·같은 규칙(429·503·404면 다음)
describe('extractViaChain', () => {
  const res = (status: number, text = '') => ({ ok: status === 200, status, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });
  const modelOf = (url: string) => /models\/([^:]+):/.exec(url)![1];
  it('429→503→404 건너뛰고 성공한 모델의 이름 배열을 낸다, 호출한 모델 순서 기록', async () => {
    const { extractViaChain, EXTRACT_CHAIN } = await import('../scripts/criteria-verify-lib.ts');
    const seen: string[] = [];
    const [a, b, c, d] = EXTRACT_CHAIN;
    const fetchImpl = async (url: string) => { const m = modelOf(url); seen.push(m); return m === a ? res(429) : m === b ? res(503) : m === c ? res(404) : res(200, '["Impact","Design"]'); };
    const r = await extractViaChain('k', 'p', fetchImpl as never, { attemptMs: 200, sleep: async () => {} });
    expect(r).toEqual({ names: ['Impact', 'Design'], model: d });
    expect(seen).toEqual([a, b, c, d]);
  });
  it('전부 실패면 null, 400은 넘기지 않는다', async () => {
    const { extractViaChain, EXTRACT_CHAIN } = await import('../scripts/criteria-verify-lib.ts');
    const seen: string[] = [];
    expect(await extractViaChain('k', 'p', (async (u: string) => { seen.push(modelOf(u)); return res(503); }) as never, { attemptMs: 200, sleep: async () => {} })).toBeNull();
    expect(seen).toEqual(EXTRACT_CHAIN);
    const seen2: string[] = [];
    expect(await extractViaChain('k', 'p', (async (u: string) => { seen2.push(modelOf(u)); return res(400); }) as never, { attemptMs: 200, sleep: async () => {} })).toBeNull();
    expect(seen2).toHaveLength(1);
  });
  it('모델이 JSON 아닌 글을 내면 다음 모델로(빈 답과 구분: [] 는 정상 답)', async () => {
    const { extractViaChain, EXTRACT_CHAIN } = await import('../scripts/criteria-verify-lib.ts');
    const fetchImpl = async (u: string) => (modelOf(u) === EXTRACT_CHAIN[0] ? res(200, 'sorry') : res(200, '[]'));
    expect(await extractViaChain('k', 'p', fetchImpl as never, { attemptMs: 200, sleep: async () => {} })).toEqual({ names: [], model: EXTRACT_CHAIN[1] });
  });
});
