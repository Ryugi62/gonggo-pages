import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.mjs';
import { createStore } from '../src/store.mjs';
import { createDraftService, ORIGINS } from '../src/draft.mjs';

// SPEC-AI초안맛보기 §2 — 초안 경로: 금지 공고 LLM 0 · 캐시 · 속도 제한 · 위반·시한 초과는 준비 틀 신호 · CORS.
const KEY = 'test-key-not-real-1234';
const BODY_OK = (first = '가'.repeat(260)) => `## 창의성\n${first} [내 경험]\n## 실현가능성\n${'나'.repeat(120)} [내 경험]`;
const ok = (text) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });

const inputs = {
  'a-1': { l: { name: '감귤 아이디어 공모전', organizer: '제주', eligibilityQuote: '누구나', judging: '창의성 50 실현가능성 50', aiUse: 'UNSTATED', kit: null }, criteria: [{ name: '창의성', weight: 50 }, { name: '실현가능성', weight: 50 }], purpose: { text: '', fromSource: false } },
  'a-2': { l: { name: '두번째 공모전', organizer: '서울', eligibilityQuote: '누구나', judging: '창의성 50 실현가능성 50', aiUse: 'ALLOWED', kit: null }, criteria: [{ name: '창의성', weight: 50 }, { name: '실현가능성', weight: 50 }], purpose: { text: '', fromSource: false } },
  'f-1': { l: { name: '금지 공모전', aiUse: 'FORBIDDEN' }, criteria: [{ name: '창의성', weight: 50 }], purpose: { text: '', fromSource: false } },
  'n-1': { l: { name: '평가항목 없는 공모전', aiUse: 'UNSTATED' }, criteria: [], purpose: { text: '', fromSource: false } },
};

let dir, calls, clock, fetchImpl, svc, base, srv;
async function boot(opts = {}) {
  dir = mkdtempSync(join(tmpdir(), 'draft-'));
  calls = []; clock = { now: Date.parse('2026-12-07T03:00:00Z') };
  fetchImpl = opts.fetchImpl ?? (async (url, init) => { calls.push({ url, init }); return ok(BODY_OK()); });
  svc = createDraftService({ inputs, cacheDir: dir, fetchImpl, apiKey: 'apiKey' in opts ? opts.apiKey : KEY, now: () => clock.now, waitMs: 200, rpm: 5, dailyCap: 10, ...opts.svc });
  const store = createStore(join(dir, 'team.json'));
  srv = createServer(createApp({ store, now: () => clock.now, draft: svc }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
}
const stop = () => new Promise((r) => srv.close(r));
const get = async (q, headers = {}) => { const r = await fetch(`${base}/api/team/draft?${q}`, { headers }); const t = await r.text(); return { status: r.status, json: JSON.parse(t), text: t, headers: r.headers }; };

describe('초안 경로', () => {
  beforeEach(async () => { if (srv) await stop().catch(() => {}); await boot(); });
  after(async () => { await stop().catch(() => {}); });

  it('첫 요청: Gemini 1회(키는 x-goog-api-key 헤더만) → 맛보기 앞부분만', async () => {
    const r = await get('s=a-1');
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.preview.heading, '창의성');
    assert.ok(r.json.preview.text.length <= 201 && r.json.preview.truncated);
    assert.equal(r.json.sections, undefined);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].init.headers['x-goog-api-key'], KEY);
    assert.ok(!calls[0].url.includes(KEY));
    assert.ok(!r.text.includes(KEY));
  });

  it('같은 공고 두 번째는 캐시 — LLM 0회, 같은 앞부분, 새 서비스(재시작)에서도 파일에서', async () => {
    const a = await get('s=a-1'); const b = await get('s=a-1');
    assert.equal(calls.length, 1);
    assert.deepEqual(b.json.preview, a.json.preview);
    assert.ok(existsSync(join(dir, 'a-1.json')));
    const svc2 = createDraftService({ inputs, cacheDir: dir, fetchImpl: async () => { throw new Error('호출 금지'); }, apiKey: KEY, now: () => clock.now, rpm: 5, dailyCap: 10 });
    const c = await svc2.handle({ slug: 'a-1', ip: '9.9.9.9' });
    assert.deepEqual(c.json.preview, a.json.preview);
  });

  it('full=1이면 전체 항목, 아니면 앞부분만', async () => {
    const r = await get('s=a-1&full=1');
    assert.equal(r.json.sections.length, 2);
    assert.equal(r.json.sections[1].heading, '실현가능성');
    assert.equal(r.json.preview.heading, '창의성');
  });

  it('POST {slug, full}도 같은 응답', async () => {
    const r = await fetch(`${base}/api/team/draft`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: 'a-1' }) });
    const j = await r.json();
    assert.equal(r.status, 200); assert.equal(j.ok, true);
  });

  it('AI 금지 공고는 LLM 0회 + 준비 틀 신호', async () => {
    const r = await get('s=f-1');
    assert.equal(r.status, 200);
    assert.deepEqual({ fallback: r.json.fallback, reason: r.json.reason }, { fallback: 'frame', reason: 'ai_forbidden' });
    assert.equal(calls.length, 0);
  });

  it('평가항목 없는 공고·모르는 공고·slug 없음', async () => {
    assert.equal((await get('s=n-1')).json.reason, 'no_criteria');
    const u = await get('s=nope'); assert.equal(u.status, 404); assert.equal(u.json.fallback, 'frame'); assert.equal(u.json.reason, 'unknown_slug');
    assert.equal((await get('s=..%2Fx')).status, 404);
    assert.equal((await get('')).status, 400);
    assert.equal(calls.length, 0);
  });

  it('draftViolations 위반(지어낸 수상·연도)이면 캐시하지 않고 준비 틀', async () => {
    await stop();
    await boot({ fetchImpl: async () => ok(BODY_OK('2019년 대상 수상 경험으로 ' + '가'.repeat(250))) });
    const r = await get('s=a-1');
    assert.equal(r.json.fallback, 'frame'); assert.equal(r.json.reason, 'violation');
    assert.equal(readdirSync(dir).filter((f) => f === 'a-1.json').length, 0);
  });

  it('목차가 어긋난 글도 준비 틀(parseDraft 불합격)', async () => {
    await stop();
    await boot({ fetchImpl: async () => ok('## 엉뚱한 항목\n' + '가'.repeat(300)) });
    assert.equal((await get('s=a-1')).json.reason, 'bad_format');
  });

  it('LLM 오류·키 없음은 준비 틀', async () => {
    await stop();
    await boot({ fetchImpl: async () => ({ ok: false, status: 500, json: async () => ({}) }) });
    assert.equal((await get('s=a-1')).json.reason, 'llm_error');
    await stop();
    await boot({ apiKey: '' });
    assert.equal((await get('s=a-1')).json.reason, 'llm_error');
    assert.equal(calls.length, 0);
  });

  it('시한(waitMs) 안에 못 끝나면 준비 틀 신호를 바로 주고, 뒤에서 만들어 캐시에 넣는다', async () => {
    await stop();
    let release;
    const gate = new Promise((r) => { release = r; });
    await boot({ fetchImpl: async () => { calls.push(1); await gate; return ok(BODY_OK()); } });
    const t0 = Date.now();
    const r = await get('s=a-1');
    assert.ok(Date.now() - t0 < 1500);
    assert.deepEqual({ f: r.json.fallback, why: r.json.reason }, { f: 'frame', why: 'warming' });
    release();
    await new Promise((r2) => setTimeout(r2, 50));
    const again = await get('s=a-1');
    assert.equal(again.json.ok, true);
    assert.equal(calls.length, 1);
  });

  it('동시에 같은 공고가 와도 LLM은 1회', async () => {
    await Promise.all([get('s=a-1'), get('s=a-1'), get('s=a-1')]);
    assert.equal(calls.length, 1);
  });

  it('IP(X-Forwarded-For 첫 값)당 분당 N회 초과는 429, 다른 IP·1분 뒤는 통과', async () => {
    const h = { 'x-forwarded-for': '1.1.1.1, 10.0.0.1' };
    for (let i = 0; i < 5; i++) assert.equal((await get('s=a-1', h)).status, 200);
    const over = await get('s=a-1', h);
    assert.equal(over.status, 429); assert.equal(over.json.fallback, 'frame'); assert.equal(over.json.reason, 'rate_limited');
    assert.equal((await get('s=a-1', { 'x-forwarded-for': '2.2.2.2' })).status, 200);
    clock.now += 61_000;
    assert.equal((await get('s=a-1', h)).status, 200);
  });

  it('하루 LLM 호출 상한 — 넘으면 새 생성만 막고 캐시는 계속', async () => {
    await stop();
    await boot({ svc: { dailyCap: 1 } });
    assert.equal((await get('s=a-1')).json.ok, true);
    const r = await get('s=a-2');
    assert.equal(r.json.reason, 'daily_cap');
    assert.equal((await get('s=a-1')).json.ok, true);
    clock.now += 24 * 3600_000;
    assert.equal((await get('s=a-2')).json.ok, true);
  });

  it('CORS — 미니앱·웹 입구 Origin만 허용, 그 밖은 헤더 없음, OPTIONS 204', async () => {
    for (const o of ['https://gonggokok.apps.tossmini.com', 'https://gonggokok.private-web.tossmini.com', 'https://gonggo.oaksoo.com']) {
      assert.ok(ORIGINS.includes(o), o);
      const r = await get('s=a-1', { origin: o });
      assert.equal(r.headers.get('access-control-allow-origin'), o);
      assert.match(r.headers.get('vary') ?? '', /Origin/);
    }
    const bad = await get('s=a-1', { origin: 'https://evil.example' });
    assert.equal(bad.headers.get('access-control-allow-origin'), null);
    const pre = await fetch(`${base}/api/team/draft`, { method: 'OPTIONS', headers: { origin: 'https://gonggokok.apps.tossmini.com', 'access-control-request-method': 'POST' } });
    assert.equal(pre.status, 204);
    assert.equal(pre.headers.get('access-control-allow-origin'), 'https://gonggokok.apps.tossmini.com');
    assert.match(pre.headers.get('access-control-allow-methods'), /POST/);
    const preBad = await fetch(`${base}/api/team/draft`, { method: 'OPTIONS', headers: { origin: 'https://evil.example' } });
    assert.equal(preBad.headers.get('access-control-allow-origin'), null);
  });
});

describe('초안 입력·vendor', () => {
  it('vendor 초안 모듈은 core 원본과 바이트가 같다', () => {
    for (const f of ['aiDraft.ts', 'aiUse.ts']) {
      const core = new URL(`../../../../gonggokok/packages/core/src/domain/${f}`, import.meta.url);
      if (!existsSync(core)) return; // 저장소 밖(컨테이너)에서는 건너뜀
      assert.equal(readFileSync(new URL(`../vendor/${f}`, import.meta.url), 'utf8'), readFileSync(core, 'utf8'), f);
    }
  });
  it('빌드가 만든 data/draft-input.json — 항목 꼴·금지 공고 표시·프롬프트 생성', async () => {
    const f = new URL('../data/draft-input.json', import.meta.url);
    if (!existsSync(f)) return;
    const { draftPrompt } = await import('../vendor/aiDraft.ts');
    const { draftAllowed } = await import('../vendor/aiUse.ts');
    const all = JSON.parse(readFileSync(f, 'utf8'));
    const keys = Object.keys(all);
    assert.ok(keys.length > 100, `항목 ${keys.length}`);
    let usable = 0;
    for (const [slug, e] of Object.entries(all)) {
      assert.match(slug, /^[a-z0-9-]+$/);
      if (!draftAllowed(e.l) || !e.criteria.length) continue;
      assert.ok(draftPrompt(e.l, { criteria: e.criteria, purpose: e.purpose }).length > 50, slug);
      usable++;
    }
    assert.ok(usable > 50, `초안 가능 ${usable}`);
  });
});
