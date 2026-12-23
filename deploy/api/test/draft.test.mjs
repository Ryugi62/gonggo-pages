import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.mjs';
import { createStore } from '../src/store.mjs';
import { createDraftService, ORIGINS } from '../src/draft.mjs';

// SPEC-AI초안맛보기 §2 — 초안 경로: 금지 공고 LLM 0 · 캐시 · 속도 제한 · 위반·시한 초과는 준비 틀 신호 · CORS.
const KEY = 'test-key-not-real-1234';
// 뼈대 꼴 — 항목마다 쓸 것 · 넣을 근거 · 예시 문장([내 경험] 자리). 첫 항목은 맛보기 200자를 넘기도록 pad로 늘린다.
const SK = (n, pad = '') => `- 쓸 것: 심사위원이 ${n}에서 보는 점을 한 줄로 적어요 ${pad}\n- 넣을 근거: ${n === '창의성' ? '기존 방식과의 차이를 정리한 비교표' : '단계별 실행 일정과 필요한 자원 목록'}\n- 예시 문장: [내 경험]에서 겪은 일을 한 문장으로 풀어요`;
const BODY_OK = (pad = '가'.repeat(200)) => `## 창의성\n${SK('창의성', pad)}\n## 실현가능성\n${SK('실현가능성')}`;
const ok = (text) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });

const inputs = {
  'a-1': { l: { name: '감귤 아이디어 공모전', organizer: '제주', eligibilityQuote: '누구나', judging: '창의성 50 실현가능성 50', aiUse: 'UNSTATED', kit: null }, criteria: [{ name: '창의성', weight: 50 }, { name: '실현가능성', weight: 50 }], purpose: { text: '', fromSource: false } },
  'a-2': { l: { name: '두번째 공모전', organizer: '서울', eligibilityQuote: '누구나', judging: '창의성 50 실현가능성 50', aiUse: 'ALLOWED', kit: null }, criteria: [{ name: '창의성', weight: 50 }, { name: '실현가능성', weight: 50 }], purpose: { text: '', fromSource: false } },
  'f-1': { l: { name: '금지 공모전', aiUse: 'FORBIDDEN' }, criteria: [{ name: '창의성', weight: 50 }], purpose: { text: '', fromSource: false } },
  'n-1': { l: { name: '평가항목 없는 공모전', aiUse: 'UNSTATED' }, criteria: [], purpose: { text: '', fromSource: false } },
  // 급부 지원(장려금) — 신청서·계획서가 본질이 아니라 초안 대신 준비 틀(not_writing)
  'w-1': { l: { name: '아이돌보는 아빠장려금 지원', category: '지원사업', organizer: '고용노동부', eligibilityQuote: '누구나', judging: null, aiUse: 'UNSTATED', kit: null }, source: '분류 기본', criteria: [{ name: '사업 타당성', weight: null, pos: 0, evidence: [] }], purpose: { text: '', fromSource: false } },
  // 화면은 배점순(실현가능성 먼저)이지만 초안 목차는 원문 순서(pos) — 창의성 먼저
  'p-1': { l: { name: '순서 시험 공모전', category: '공모전', organizer: '제주', eligibilityQuote: '누구나', judging: '창의성 30 실현가능성 50', aiUse: 'UNSTATED', kit: null }, source: '공식', criteria: [{ name: '실현가능성', weight: 50, pos: 1, evidence: ['실행 일정표(주 단위)'] }, { name: '창의성', weight: 30, pos: 0, evidence: ['비교표 한 장'] }], purpose: { text: '', fromSource: false } },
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
// 누르기 — 새로 만드는 길은 POST make 하나(12/23). 화면이 여는 GET은 draftQuota.test.mjs
const get = async (q, headers = {}) => { const p = new URLSearchParams(q); const r = await fetch(`${base}/api/team/draft`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ slug: p.get('s') ?? undefined, full: p.get('full') === '1', make: true }) }); const t = await r.text(); return { status: r.status, json: JSON.parse(t), text: t, headers: r.headers }; };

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

  it('목차가 같아도 제출물 원문이 바뀌면 개인 초안을 갱신한다', async () => {
    const request = { slug: 'a-1', idea: '감귤 수확 지도', full: true };
    await svc.handle(request);
    const updated = structuredClone(inputs);
    updated['a-1'].l.deliverable = '시연 영상만 제출';
    const next = createDraftService({ inputs: updated, cacheDir: dir, fetchImpl, apiKey: KEY });
    await next.handle(request);
    await next.handle(request);
    assert.equal(calls.length, 2);
    assert.match(calls[1].init.body, /시연 영상만 제출/);
  });

  for (const [kind, corrupt] of Object.entries({
    '배점과 숫자가 같은 가짜 상금': s => [{...s[0], body: s[0].body.replace('한 줄로', '50만원을 한 줄로')}, s[1]],
    '머리말만 바꾼 본문': s => [s[0], {...s[1], body: s[0].body.replaceAll('창의성', '실현가능성')}],
    '중복 항목': s => [s[0], s[0]],
    '순서 뒤바뀜': s => s.reverse(),
    '빈 본문': s => [{...s[0], body: ''}, s[1]],
    '잘못된 자료형': () => [null, null],
  })) it('캐시 재검사 — ' + kind, async () => {
    const request = { slug: 'p-1', full: true };
    const first = await svc.handle(request);
    const file = join(dir, 'p-1.json');
    const cached = JSON.parse(readFileSync(file, 'utf8'));
    cached.sections = corrupt(cached.sections);
    writeFileSync(file, JSON.stringify(cached));
    assert.deepEqual((await svc.handle(request)).json.sections, first.json.sections);
    assert.equal(calls.length, 2);
  });

  // 12/07 판정 4회차: 캐시는 만들 때 한 번만 검사돼 뒤에 강화된 검사(프롬프트 설명 새어 나옴)에 걸리는 옛 초안이 계속 나갔다 → 꺼낼 때 지금 검사로 다시
  it('옛 캐시가 지금 검사(draftViolations)에 걸리면 내보내지 않고 새로 만든다', async () => {
    writeFileSync(join(dir, 'a-1.json'), JSON.stringify({ sections: [{ heading: '창의성', body: '- 쓸 것: 2031년 대상 수상 경력과 777만원 상금을 적어요\n- 예시 문장: [내 경험]' }, { heading: '실현가능성', body: '- 쓸 것: 일정' }] }));
    const r = await get('s=a-1&full=1');
    assert.equal(calls.length, 1, '옛 캐시를 버리고 LLM 1회');
    assert.equal(r.json.ok, true);
    assert.ok(!JSON.stringify(r.json).includes('777만원'));
  });

  // 12/08 어플 8회차 r1: 디카시 캐시가 평가항목을 고치기 전(실현 가능성) 목차 그대로 나갔다 → 캐시 목차가 지금 평가항목과 다르면 버리고 새로
  it('옛 캐시의 목차가 지금 평가항목과 다르면 내보내지 않고 새로 만든다', async () => {
    writeFileSync(join(dir, 'a-1.json'), JSON.stringify({ sections: [{ heading: '창의성', body: SK('창의성') }, { heading: '시장성', body: SK('시장성') }] }));
    const r = await get('s=a-1&full=1');
    assert.equal(calls.length, 1, '목차가 바뀐 옛 캐시를 버리고 LLM 1회');
    assert.deepEqual(r.json.headings, ['창의성', '실현가능성']);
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
    const r = await fetch(`${base}/api/team/draft`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: 'a-1', make: true }) });
    const j = await r.json();
    assert.equal(r.status, 200); assert.equal(j.ok, true);
  });

  it('AI 금지 공고는 LLM 0회 + 준비 틀 신호', async () => {
    const r = await get('s=f-1');
    assert.equal(r.status, 200);
    assert.deepEqual({ fallback: r.json.fallback, reason: r.json.reason }, { fallback: 'frame', reason: 'ai_forbidden' });
    assert.equal(calls.length, 0);
  });

  it('급부 지원(장려금·대출·수수료 환급)은 LLM 0회 + not_writing 준비 틀 신호', async () => {
    const r = await get('s=w-1');
    assert.equal(r.status, 200);
    assert.deepEqual({ fallback: r.json.fallback, reason: r.json.reason }, { fallback: 'frame', reason: 'not_writing' });
    assert.equal(calls.length, 0);
  });

  it('목차는 원문 순서(pos) — 프롬프트·검사 모두, 근거 후보가 프롬프트에 실린다', async () => {
    const order = (n) => `## 창의성\n${SK('창의성')}\n## 실현가능성\n${SK('실현가능성')}`;
    await stop();
    await boot({ fetchImpl: async (url, init) => { calls.push({ url, init }); return ok(order()); } });
    const r = await get('s=p-1');
    assert.equal(r.json.ok, true);
    assert.equal(r.json.headings.join(), '창의성,실현가능성');
    const prompt = JSON.parse(calls[0].init.body).contents[0].parts[0].text;
    assert.ok(prompt.indexOf('## 창의성') < prompt.indexOf('## 실현가능성'));
    assert.ok(prompt.includes('실행 일정표(주 단위)'));
    assert.ok(!/\d+\s*자(?!리)/.test(prompt), '지시문에 글자 수가 없다');
  });

  it('뼈대 꼴이 아닌 줄글·규칙 문구가 새어 나온 글·자리표시 밖 경험 단정은 준비 틀', async () => {
    for (const [text, reason] of [
      ['## 창의성\n' + '가'.repeat(260) + ' [내 경험]\n## 실현가능성\n' + '나'.repeat(120), 'bad_format'],
      [BODY_OK().replace('단계별 실행 일정과 필요한 자원 목록', '기존 방식과의 차이를 정리한 비교표').replace('실현가능성에서 보는 점을 한 줄로 적어요 ', '실현가능성에서 보는 점을 한 줄로 적어요 ' + '가'.repeat(200)), 'repeated_sections'],
      [BODY_OK('[규칙 준수를 위해 200자 이상으로 작성된 뼈대 예시입니다]'), 'violation'],
      [BODY_OK('저는 3년간 동아리를 운영했습니다.'), 'violation'],
    ]) {
      await stop();
      await boot({ fetchImpl: async () => ok(text) });
      const rejection = (await get('s=a-1')).json;
      assert.equal(rejection.reason, reason, text.slice(0, 40));
      if (reason === 'repeated_sections') {
        assert.equal(rejection.retryAfterMs, 3000);
        clock.now += 2000;
        assert.equal((await get('s=a-1')).json.retryAfterMs, 1000);
      }
      assert.equal(readdirSync(dir).filter((f) => f === 'a-1.json').length, 0);
    }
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
    for (const f of ['aiDraft.ts', 'aiUse.ts', 'ideaDraft.ts']) {
      const core = new URL(`../../../../gonggokok/packages/core/src/domain/${f}`, import.meta.url);
      if (!existsSync(core)) return; // 저장소 밖(컨테이너)에서는 건너뜀
      assert.equal(readFileSync(new URL(`../vendor/${f}`, import.meta.url), 'utf8'), readFileSync(core, 'utf8'), f);
    }
  });
  it('빌드가 만든 data/draft-input.json — 항목 꼴·금지 공고 표시·프롬프트 생성', async () => {
    const f = new URL('../data/draft-input.json', import.meta.url);
    if (!existsSync(f)) return;
    const { draftPrompt, draftGate } = await import('../vendor/aiDraft.ts');
    const all = JSON.parse(readFileSync(f, 'utf8'));
    const keys = Object.keys(all);
    assert.ok(keys.length > 100, `항목 ${keys.length}`);
    let usable = 0, notWriting = 0;
    for (const [slug, e] of Object.entries(all)) {
      assert.match(slug, /^[a-z0-9-]+$/);
      const gate = draftGate(e.l, { criteria: e.criteria, source: e.source });
      if (gate === 'not_writing') { notWriting++; assert.equal(draftPrompt(e.l, { criteria: e.criteria, purpose: e.purpose, source: e.source }), '', slug); continue; }
      if (gate) continue;
      const p = draftPrompt(e.l, { criteria: e.criteria, purpose: e.purpose, source: e.source });
      assert.ok(p.length > 50 && p.includes('쓸 것') && p.includes('[내 경험]'), slug);
      assert.ok(e.criteria.every((c) => typeof c.pos === 'number' && Array.isArray(c.evidence)), `${slug}: pos·evidence`);
      usable++;
    }
    assert.ok(usable > 50, `초안 가능 ${usable}`);
    assert.ok(notWriting > 30, `준비 틀만(급부 지원) ${notWriting}`);
  });
});
