// 이름을 밝힌 크롤러는 저장된 초안만 보고 새 초안은 만들지 못한다(12/22 — 초안 성공 응답 428건 중 334건이 크롤러·봇, 새 초안마다 T3 크레딧·Gemini 소비).
import { describe, it, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.mjs';
import { createStore } from '../src/store.mjs';
import { createDraftService } from '../src/draft.mjs';
import { isCrawler } from '../src/crawler.mjs';

const W = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)';
const BOTS = [
  `${W} Chrome/131.0.0.0 Safari/537.36; compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot`,
  `${W} Chrome/159.0.0.0 Safari/537.36 (compatible; meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))`,
  `${W} Chrome/159.0.0.0 Safari/537.36 (compatible; meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))`,
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko; compatible; Yeti/1.1; +https://naver.me/spd) Chrome/153.0.0.0 Safari/537.36',
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/136.0.0.0 Safari/537.36',
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.4; +https://openai.com/gptbot)',
  'Mozilla/5.0 (compatible; ExaSearchBot/1.0; +https://crawler.exa.ai/)',
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; GoogleOther)',
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
];
// 사람 앱 브라우저·기기 이름과 우리 데우기 도구는 막지 않는다
const PASS = [
  `${W} Chrome/159.0.0.0 Safari/537.36`,
  'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/605.1 NAVER(inapp; search; 2100; 12.24.72; 16)',
  'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/150.0.0.0 Mobile Safari/537.36 KAKAOTALK/25.1.0',
  'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36 DaumApps/8.0',
  'Mozilla/5.0 (Linux; Android 10; CUBOT X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36',
  'node', '', undefined,
];

describe('크롤러는 새 초안을 만들지 않는다', () => {
  let srv, base, dir, calls = 0;
  const text = ['창의성', '실현가능성'].map((n) => `## ${n}\n- 쓸 것: 심사위원이 ${n}에서 보는 점을 한 줄로 적어요 ${n === '창의성' ? '가'.repeat(200) : ''}\n- 넣을 근거: ${n === '창의성' ? '기존 방식과의 차이를 정리한 비교표' : '단계별 실행 일정과 필요한 자원 목록'}\n- 예시 문장: [내 경험]에서 겪은 일을 한 문장으로 풀어요`).join('\n');
  const entry = { l: { name: '감귤 아이디어 공모전', organizer: '제주', eligibilityQuote: '누구나', judging: '창의성 50 실현가능성 50', aiUse: 'UNSTATED', kit: null }, criteria: [{ name: '창의성', weight: 50 }, { name: '실현가능성', weight: 50 }], purpose: { text: '', fromSource: false } };
  const get = async (ua, init = {}) => { const r = await fetch(`${base}/api/team/draft?s=a-1`, { ...init, headers: { 'user-agent': ua, ...init.headers } }); return { status: r.status, json: await r.json() }; };
  const files = () => readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'team.json' && f !== '_day.json');
  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'draft-bot-'));
    const draft = createDraftService({ inputs: { 'a-1': entry }, cacheDir: dir, apiKey: 'k', waitMs: 500, rpm: 100, fetchImpl: async () => { calls += 1; return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) }; } });
    srv = createServer(createApp({ store: createStore(join(dir, 'team.json')), draft }));
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
  });
  after(() => new Promise((r) => srv.close(r)));

  it('이름 판별', () => {
    for (const ua of BOTS) assert.equal(isCrawler(ua), true, ua);
    for (const ua of PASS) assert.equal(isCrawler(ua), false, String(ua));
  });
  it('초안이 없으면 준비 틀만 — 모델 호출 0·저장 파일 0 (GET·POST)', async () => {
    for (const ua of BOTS) {
      const r = await get(ua);
      assert.deepEqual([r.status, r.json], [200, { fallback: 'frame', reason: 'not_made' }], ua);
    }
    const p = await get(BOTS[0], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: 'a-1', idea: '남는 감귤 껍질로 포장재 만들기' }) });
    assert.equal(p.json.reason, 'crawler');
    assert.equal(calls, 0); assert.deepEqual(files(), []);
  });
  it('사람은 그대로 만들고, 만들어진 초안은 크롤러에게도 보인다', async () => {
    assert.equal((await get(PASS[0], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: 'a-1', make: true }) })).json.ok, true);
    assert.equal(calls, 1); assert.deepEqual(files(), ['a-1.json']);
    assert.equal((await get(BOTS[1])).json.ok, true);
    assert.equal(calls, 1);
  });
});
