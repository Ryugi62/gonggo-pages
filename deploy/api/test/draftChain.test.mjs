import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDraftService, MODEL_CHAIN } from '../src/draft.mjs';

// 모델 대체 사슬(2026-12-07 한도 소진 장애) — 429·503·404면 다음 모델, 성공한 모델 이름을 응답과 캐시에 남긴다.
const SK = (n, pad = '') => `- 쓸 것: 심사위원이 ${n}에서 보는 점을 한 줄로 적어요 ${pad}\n- 넣을 근거: 공고 원문 표현 한 군데와 내 자료 한 가지\n- 예시 문장: [내 경험]에서 겪은 일을 한 문장으로 풀어요`;
const BODY = `## 창의성\n${SK('창의성', '가'.repeat(200))}\n## 실현가능성\n${SK('실현가능성')}`;
const okRes = { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: BODY }] } }] }) };
const err = (status) => ({ ok: false, status, json: async () => ({}) });
const inputs = {
  'a-1': { l: { name: '감귤 아이디어 공모전', organizer: '제주', eligibilityQuote: '누구나', judging: '창의성 50 실현가능성 50', aiUse: 'UNSTATED', kit: null }, source: '공식', criteria: [{ name: '창의성', weight: 50, pos: 0, evidence: [] }, { name: '실현가능성', weight: 50, pos: 1, evidence: [] }], purpose: { text: '', fromSource: false } },
};
const modelOf = (url) => /models\/([^:]+):generateContent/.exec(url)[1];
function boot(by, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'chain-'));
  const clock = { now: Date.parse('2026-12-07T03:00:00Z') };
  const seen = [];
  const fetchImpl = async (url) => { const m = modelOf(url); seen.push(m); const r = by[m]; return typeof r === 'function' ? r() : (r ?? err(500)); };
  const svc = createDraftService({ inputs, cacheDir: dir, fetchImpl, apiKey: 'k', now: () => clock.now, waitMs: 500, ...extra });
  return { svc, seen, dir, clock };
}
const [M0, M1, M2] = MODEL_CHAIN;

describe('모델 대체 사슬', () => {
  it('사슬은 상수 — 첫 모델이 3.1-flash-lite, 신규 불가(2.5-flash-lite)는 없다', () => {
    assert.equal(MODEL_CHAIN[0], 'gemini-3.1-flash-lite');
    assert.ok(MODEL_CHAIN.includes('gemini-2.5-flash'));
    assert.ok(!MODEL_CHAIN.includes('gemini-2.5-flash-lite'));
    assert.equal(new Set(MODEL_CHAIN).size, MODEL_CHAIN.length);
  });
  it('첫 모델이 되면 거기서 끝 — 응답·캐시에 모델 이름', async () => {
    const { svc, seen, dir } = boot({ [M0]: okRes });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.ok, true);
    assert.equal(r.json.model, M0);
    assert.deepEqual(seen, [M0]);
    assert.equal(JSON.parse(readFileSync(join(dir, 'a-1.json'), 'utf8')).model, M0);
  });
  it('429 → 다음 모델, 503 → 다음 모델, 404 → 다음 모델, 성공한 모델이 기록된다', async () => {
    const { svc, seen, dir } = boot({ [M0]: err(429), [M1]: err(503), [M2]: okRes });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.ok, true);
    assert.equal(r.json.model, M2);
    assert.deepEqual(seen, [M0, M1, M2]);
    assert.equal(JSON.parse(readFileSync(join(dir, 'a-1.json'), 'utf8')).model, M2);
    const b = boot({ [M0]: err(404), [M1]: okRes });
    assert.equal((await b.svc.handle({ slug: 'a-1' })).json.model, M1);
  });
  it('캐시 적중 응답에도 모델 이름', async () => {
    const { svc, seen } = boot({ [M0]: err(429), [M1]: okRes });
    await svc.handle({ slug: 'a-1' });
    const again = await svc.handle({ slug: 'a-1' });
    assert.equal(again.json.model, M1);
    assert.equal(seen.length, 2);
  });
  it('사슬 전부 실패면 지금처럼 준비 틀 신호(llm_error)', async () => {
    const { svc, seen } = boot({});
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.fallback, 'frame');
    assert.equal(r.json.reason, 'llm_error');
    assert.deepEqual(seen, MODEL_CHAIN);
  });
  it('모델마다 받는 생각 설정이 다르다 — 3.5 이상·latest는 thinkingLevel, 앞 모델은 thinkingBudget 0(12/22 장애: 3.5-flash-lite가 thinkingBudget 0을 400으로 거절해 사슬이 거기서 멈췄다)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'chain-'));
    const sent = {};
    const fetchImpl = async (url, init) => {
      const m = modelOf(url); const t = JSON.parse(init.body).generationConfig.thinkingConfig; sent[m] = t;
      const newer = /3\.[5-9]|latest/.test(m);
      if (newer && 'thinkingBudget' in t) return err(400);
      return m === 'gemini-3.5-flash-lite' ? okRes : err(429);
    };
    const svc = createDraftService({ inputs, cacheDir: dir, fetchImpl, apiKey: 'k', waitMs: 500 });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.model, 'gemini-3.5-flash-lite');
    assert.deepEqual(sent['gemini-3.1-flash-lite'], { thinkingBudget: 0 });
    assert.deepEqual(sent['gemini-2.5-flash'], { thinkingBudget: 0 });
    assert.deepEqual(sent['gemini-3.5-flash-lite'], { thinkingLevel: 'minimal' });
  });
  it('400 같은 요청 문제는 다음 모델로 넘기지 않는다(키·요청이 틀린 것)', async () => {
    const { svc, seen } = boot({ [M0]: err(400), [M1]: okRes });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.fallback, 'frame');
    assert.deepEqual(seen, [M0]);
  });
  it('한도 소진·과부하로 막힌 모델은 잠깐 건너뛴다 — 다음 공고는 처음부터 되는 모델로', async () => {
    const two = { ...inputs, 'a-2': inputs['a-1'] };
    const dir = mkdtempSync(join(tmpdir(), 'chain-'));
    const seen = []; const clock = { now: Date.parse('2026-12-07T03:00:00Z') };
    const fetchImpl = async (url) => { const m = modelOf(url); seen.push(m); return m === M0 ? err(429) : okRes; };
    const svc = createDraftService({ inputs: two, cacheDir: dir, fetchImpl, apiKey: 'k', now: () => clock.now, waitMs: 500 });
    await svc.handle({ slug: 'a-1' });
    seen.length = 0;
    await svc.handle({ slug: 'a-2' });
    assert.deepEqual(seen, [M1]);
  });
  it('응답이 안 오는 모델은 시도별 시한(attemptMs)에서 끊고 다음 모델로', async () => {
    const hang = () => new Promise(() => {});
    const { svc, seen } = boot({ [M0]: hang, [M1]: okRes }, { attemptMs: 30, waitMs: 2000 });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.ok, true);
    assert.equal(r.json.model, M1);
    assert.deepEqual(seen, [M0, M1]);
  });
  const text = (t) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: t }] } }] }) });
  it('형식 불합격(bad_format)이면 다음 모델로 1회 재시도 — 성공 모델이 기록된다', async () => {
    const { svc, seen } = boot({ [M0]: text('그냥 줄글이에요'), [M1]: okRes });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.ok, true);
    assert.equal(r.json.model, M1);
    assert.deepEqual(seen, [M0, M1]);
  });
  it('재시도도 불합격이면 거기서 끝 — 공고당 LLM 응답 호출 최대 2회, 준비 틀', async () => {
    const { svc, seen } = boot({ [M0]: text('줄글 하나'), [M1]: text('줄글 둘'), [M2]: okRes });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.fallback, 'frame');
    assert.equal(r.json.reason, 'bad_format');
    assert.deepEqual(seen, [M0, M1]);
  });
  it('한도(429)로 건너뛴 호출은 재시도 횟수에 안 든다', async () => {
    const { svc, seen } = boot({ [M0]: err(429), [M1]: text('줄글'), [M2]: okRes });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.model, M2);
    assert.deepEqual(seen, [M0, M1, M2]);
  });
  it('GEMINI_MODEL로 정한 모델이 있으면 사슬 맨 앞에 둔다', async () => {
    const { svc, seen } = boot({ 'gemini-x': okRes }, { model: 'gemini-x' });
    const r = await svc.handle({ slug: 'a-1' });
    assert.equal(r.json.model, 'gemini-x');
    assert.deepEqual(seen, ['gemini-x']);
  });
});
