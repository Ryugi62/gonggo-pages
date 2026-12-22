// §65 공고별 초안 — 사용자 아이디어 반영(서버). 금지 판정·검사·캐시·속도 제한은 옛 경로 그대로, 아이디어가 있으면 공고+아이디어 해시로 따로 캐시.
// LLM은 대역(fetchImpl) — 실제 외부 호출 0. 그리고 팀 API는 미니앱 출처(ORIGINS)에서도 부를 수 있다(단위 170 토스 팀 화면).
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.mjs';
import { createStore } from '../src/store.mjs';
import { createDraftService, ORIGINS } from '../src/draft.mjs';

const SK = (n, ex) => `- 쓸 것: ${n}에서 보는 점을 한 줄로 적어요 ${'가'.repeat(120)}\n- 넣을 근거: ${n === '창의성' ? '기존 지도와 비교한 화면' : '현장 검증 일정표'}\n- 예시 문장: [내 경험]을 살려 ${ex}를 보여 줄 수 있어요`;
const prompts = [];
const llm = async (_url, init) => { const p = JSON.parse(init.body).contents[0].parts[0].text; prompts.push(p); const ex = p.includes('[지원자 아이디어') ? '혼잡도 지도 아이디어' : '해결 방법'; return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: `## 창의성\n${SK('창의성', ex)}\n## 실현가능성\n${SK('실현가능성', ex)}` }] } }] }) }; };
const inputs = {
  'a-1': { l: { name: '관광 아이디어 공모전', organizer: '제주', eligibilityQuote: '누구나', judging: '창의성 50 실현가능성 50', deliverable: '제안서 5쪽 이내', aiUse: 'UNSTATED', kit: null }, criteria: [{ name: '창의성', weight: 50, pos: 0, evidence: [] }, { name: '실현가능성', weight: 50, pos: 1, evidence: [] }], purpose: { text: '', fromSource: false } },
  'f-1': { l: { name: '금지 공모전', aiUse: 'FORBIDDEN' }, criteria: [{ name: '창의성', weight: 50 }], purpose: { text: '', fromSource: false } },
};
let srv, base, dir;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'draft-idea-'));
  const svc = createDraftService({ inputs, cacheDir: dir, fetchImpl: llm, apiKey: 'test-key-not-real', waitMs: 2000, rpm: 50, dailyCap: 20 });
  srv = createServer(createApp({ store: createStore(join(dir, 'team.json')), draft: svc }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}/api/team`;
});
after(() => new Promise((r) => srv.close(r)));
const post = async (path, body, headers = {}) => { const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { status: r.status, json: await r.json(), headers: r.headers }; };

it('아이디어 초안: 프롬프트에 아이디어·제출물 원문이 들어가고, 전체 항목을 받는다', async () => {
  const r = await post('/draft', { slug: 'a-1', idea: '관광지 혼잡도를 알려 주는 지도 앱', full: true });
  assert.equal(r.status, 200); assert.equal(r.json.ok, true);
  assert.deepEqual(r.json.sections.map((s) => s.heading), ['창의성', '실현가능성']);
  assert.match(prompts.at(-1), /관광지 혼잡도를 알려 주는 지도 앱/);
  assert.match(prompts.at(-1), /제출물\(공고 요약\): 제안서 5쪽 이내/);
});

it('아이디어 없는 초안과 캐시가 섞이지 않는다(공고 캐시 파일 + 아이디어 캐시 파일 따로)', async () => {
  const plain = await post('/draft', { slug: 'a-1', full: true, make: true });
  assert.equal(plain.status, 200);
  assert.doesNotMatch(prompts.at(-1), /지원자 아이디어/);
  const files = readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'team.json');
  assert.ok(files.includes('a-1.json'));
  assert.ok(files.some((f) => /^a-1~[0-9a-f]{12}\.json$/.test(f)), files.join(','));
  const n = prompts.length;
  await post('/draft', { slug: 'a-1', idea: '관광지 혼잡도를 알려 주는 지도 앱', full: true });
  assert.equal(prompts.length, n, '같은 아이디어는 캐시에서');
});

it('AI 금지 공고는 아이디어가 있어도 LLM 0 · ai_forbidden(요건 검토만)', async () => {
  const n = prompts.length;
  const r = await post('/draft', { slug: 'f-1', idea: '아무 아이디어' });
  assert.equal(r.json.reason, 'ai_forbidden'); assert.equal(prompts.length, n);
});

it('아이디어 검사: 300자 초과·연락처·링크는 400 bad_idea(LLM 0)', async () => {
  const n = prompts.length;
  for (const idea of ['가'.repeat(301), '010-1234-5678로 연락', 'www.example.com 참고']) {
    const r = await post('/draft', { slug: 'a-1', idea });
    assert.equal(r.status, 400, idea); assert.equal(r.json.reason, 'bad_idea');
  }
  assert.equal(prompts.length, n);
});

it('팀 API CORS: 미니앱 출처는 열리고(x-team-token 허용), 목록 밖 출처는 헤더 없음', async () => {
  const pre = await fetch(`${base}/profile`, { method: 'OPTIONS', headers: { origin: ORIGINS[0], 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,x-team-token' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), ORIGINS[0]);
  assert.match(pre.headers.get('access-control-allow-headers') ?? '', /x-team-token/);
  const bad = await fetch(`${base}/profile`, { method: 'OPTIONS', headers: { origin: 'https://evil.example' } });
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
  const g = await fetch(`${base}/profile`, { headers: { origin: ORIGINS[0], 'x-team-token': 'a'.repeat(32) } });
  assert.equal(g.headers.get('access-control-allow-origin'), ORIGINS[0]);
});
