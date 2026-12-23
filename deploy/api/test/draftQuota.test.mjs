// 12/23 자정부터 17분 동안 이름을 숨긴 로봇이 준비 화면을 한 장씩 열어 하루 한도 400건을 다 썼다(남은 기록: 주소 1,450개, 주소마다 최대 3번).
// 그래서 화면이 열릴 때(GET)는 저장된 초안만 주고, 사람이 누를 때(POST make)만 새로 만든다. 한 사람 하루 3번, 데우기 도구는 따로 상한.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.mjs';
import { createStore } from '../src/store.mjs';
import { createDraftService, PERSON_CAP, IP_CAP, WARM_CAP, DAILY_CAP, FIRST_RESERVE } from '../src/draft.mjs';

const text = ['창의성', '실현가능성'].map((n) => `## ${n}\n- 쓸 것: 심사위원이 ${n}에서 보는 점을 한 줄로 적어요\n- 넣을 근거: ${n === '창의성' ? '기존 방식과의 차이를 정리한 비교표' : '단계별 실행 일정과 필요한 자원 목록'}\n- 예시 문장: [내 경험]에서 겪은 일을 한 문장으로 풀어요`).join('\n');
const entry = { l: { name: '감귤 아이디어 공모전', organizer: '제주', eligibilityQuote: '누구나', judging: '창의성 50 실현가능성 50', aiUse: 'UNSTATED', kit: null }, criteria: [{ name: '창의성', weight: 50 }, { name: '실현가능성', weight: 50 }], purpose: { text: '', fromSource: false } };
const inputs = Object.fromEntries(Array.from({ length: 460 }, (_, i) => [`a-${i}`, entry]));
const A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', B = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb';
const good = () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });

describe('새 초안은 사람이 누를 때만', () => {
  let srv, base, dir, calls, clock, reply;
  const boot = async (opts = {}) => {
    const draft = createDraftService({ inputs, cacheDir: dir, apiKey: 'k', waitMs: 500, rpm: 1000, now: () => clock, fetchImpl: async () => { calls += 1; return reply(); }, ...opts });
    srv = createServer(createApp({ store: createStore(join(dir, 'team.json')), draft }));
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}/api/team/draft`;
  };
  const off = () => new Promise((r) => srv.close(r));
  const open = async (slug, ip = '1.1.1.1') => (await fetch(`${base}?s=${slug}&full=1`, { headers: { 'x-forwarded-for': ip } })).json();
  const press = async (slug, { ip = '1.1.1.1', ...body } = {}) => (await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ slug, full: true, make: true, ...body }) })).json();
  beforeEach(async () => { dir = mkdtempSync(join(tmpdir(), 'draft-quota-')); calls = 0; clock = Date.parse('2026-12-23T03:00:00Z'); reply = good; await boot(); });
  afterEach(off);

  it('화면을 열기만 하면 만들지 않는다 — 주소를 바꿔 가며 50장을 열어도 모델 호출 0', async () => {
    for (let i = 0; i < 50; i++) assert.deepEqual(await open(`a-${i}`, `10.0.0.${i}`), { fallback: 'frame', reason: 'not_made' });
    assert.equal(calls, 0);
  });
  it('누르면 만들고, 그다음엔 열기만 해도 보인다', async () => {
    assert.equal((await press('a-1', { who: A })).ok, true);
    assert.equal((await open('a-1', '2.2.2.2')).sections.length, 2);
    assert.equal(calls, 1);
  });
  it('오래 걸리면 만드는 중이라고 알리고, 열기만 해도 이어서 받는다', async () => {
    let go; const gate = new Promise((r) => { go = r; });
    const wait = reply; reply = () => gate.then(wait);
    await off(); await boot({ waitMs: 30 });
    assert.equal((await press('a-1', { who: A })).reason, 'warming');
    assert.equal((await open('a-1')).reason, 'warming');
    go(); await new Promise((r) => setTimeout(r, 30));
    assert.equal((await open('a-1')).ok, true);
    assert.equal(calls, 1);
  });
  it('보기만 하는 요청은 만들기와 따로 센다 — 주소 하나를 여럿이 써도 막히지 않는다', async () => {
    await off(); await boot({ rpm: 1, openRpm: 5 });
    assert.equal((await press('a-1', { who: A })).ok, true);
    for (let i = 0; i < 5; i++) assert.equal((await open('a-1')).ok, true);
    assert.equal((await open('a-1')).reason, 'rate_limited');
    assert.equal((await press('a-2', { who: B })).reason, 'rate_limited');
  });
  it('make도 아이디어도 없는 POST는 만들지 않고, 아이디어가 있으면 사람이 누른 것이다', async () => {
    assert.equal((await press('a-1', { make: undefined })).reason, 'not_made');
    assert.equal((await press('a-1', { make: undefined, idea: '남는 감귤 껍질로 포장재 만들기', who: A })).ok, true);
  });
  it('한 사람은 하루 3번 — 저장된 초안은 세지 않고, 다른 사람은 그대로, 다음 날 다시', async () => {
    assert.equal(PERSON_CAP, 3);
    for (let i = 0; i < 3; i++) assert.equal((await press(`a-${i}`, { who: A })).ok, true);
    assert.equal((await press('a-0', { who: A })).ok, true, '이미 있는 초안');
    assert.deepEqual(await press('a-5', { who: A }), { fallback: 'frame', reason: 'person_cap' });
    assert.equal((await press('a-5', { who: B })).ok, true);
    clock += 24 * 3600_000;
    assert.equal((await press('a-6', { who: A })).ok, true);
  });
  it('기기 이름을 바꿔 가며 불러도 한 주소는 하루 상한까지', async () => {
    let ok = 0;
    for (let i = 0; i < IP_CAP + 5; i++) if ((await press(`a-${i}`, { who: `cccccccc-1111-4111-8111-${String(i).padStart(12, '0')}` })).ok) ok += 1;
    assert.equal(ok, IP_CAP);
  });
  it('학교처럼 33명이 한 주소를 써도 저마다 3번씩 만든다', async () => {
    let n = 0;
    for (let p = 0; p < 33; p++) for (let i = 0; i < 3; i++) assert.equal((await press(`a-${n++}`, { who: `dddddddd-1111-4111-8111-${String(p).padStart(12, '0')}` })).ok, true, `${p}번째 사람`);
  });
  it('주소 14개로 하루치를 몰아 써도, 처음 온 주소는 3번 만들 수 있다', async () => {
    let n = 0, ok = 0;
    for (let a = 0; a < 14; a++) for (let i = 0; i < IP_CAP && n < 440; i++) if ((await press(`a-${n}`, { ip: `9.9.9.${a}`, who: `eeeeeeee-1111-4111-8111-${String(n++).padStart(12, '0')}` })).ok) ok += 1;
    assert.ok(ok <= DAILY_CAP - FIRST_RESERVE + 14 * PERSON_CAP, `몰아 쓴 곳이 ${ok}번`);
    for (let i = 0; i < PERSON_CAP; i++) assert.equal((await press(`a-${450 + i}`, { ip: '8.8.8.8', who: A })).ok, true);
    assert.equal((await press('a-455', { ip: '9.9.9.3', who: B })).reason, 'daily_cap');
    assert.equal((await press('a-456', { ip: '7.7.7.7', warm: true })).reason, 'warm_cap', '데우기는 남겨 둔 몫을 못 쓴다');
  });
  it('기기 이름이 없거나 이상하면 주소를 한 사람으로 센다', async () => {
    for (let i = 0; i < 3; i++) await press(`a-${i}`, { who: i ? '<x>' : undefined });
    assert.equal((await press('a-4')).reason, 'person_cap');
  });
  it('만들기에 실패하면 사람의 횟수를 돌려준다', async () => {
    reply = () => ({ ok: false, status: 400, json: async () => ({}) });
    for (let i = 0; i < 3; i++) assert.equal((await press(`a-${i}`, { who: A })).reason, 'llm_error');
    reply = good;
    assert.equal((await press('a-9', { who: A })).ok, true);
  });
  it('데우기 도구는 따로 상한 — 다 써도 사람 몫이 남는다', async () => {
    assert.ok(WARM_CAP <= DAILY_CAP / 2);
    await off(); await boot({ dailyCap: 4, warmCap: 2 });
    for (let i = 0; i < 2; i++) assert.equal((await press(`a-${i}`, { warm: true })).ok, true);
    assert.equal((await press('a-2', { warm: true })).reason, 'warm_cap');
    assert.equal((await press('a-3', { who: A })).ok, true);
    assert.equal((await press('a-4', { who: B })).ok, true);
    assert.equal((await press('a-5', { who: B })).reason, 'daily_cap');
  });
  it('같은 인터넷에서 하루치를 다 쓰면 내가 3번 썼다고 하지 않는다', async () => {
    await off(); await boot({ ipCap: 1 });
    assert.equal((await press('a-1', { who: A })).ok, true);
    assert.equal((await press('a-2', { who: B })).reason, 'addr_cap');
  });
  it('실패 뒤 사람이 다시 누르면 새로 만든다 — 연달아 누른 3초 안만 쉬고, 묻기만 하면 까닭을 그대로 알린다', async () => {
    const idea = '남는 감귤 껍질로 포장재 만들기';
    reply = () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '## 엉뚱' }] } }] }) });
    assert.equal((await press('a-1', { who: A, idea })).reason, 'bad_format');
    const n = calls; reply = good; clock += 1000;
    assert.equal((await press('a-1', { who: A, idea })).reason, 'bad_format'); assert.equal(calls, n);
    clock += 3000;
    assert.equal((await press('a-1', { who: A, idea, make: false })).reason, 'bad_format'); assert.equal(calls, n);
    assert.equal((await press('a-1', { who: A, idea })).ok, true); assert.equal(calls, n + 1);
  });
  it('아이디어 초안이 오래 걸리면 make:false로 물어 이어 받는다 — 새로 만들지도, 만들기 횟수로 세지도 않는다', async () => {
    const idea = '남는 감귤 껍질로 포장재 만들기';
    let go; const gate = new Promise((r) => { go = r; });
    reply = () => gate.then(good);
    await off(); await boot({ waitMs: 30, rpm: 1 });
    assert.equal((await press('a-1', { who: A, idea, make: false })).reason, 'not_made'); assert.equal(calls, 0);
    assert.equal((await press('a-1', { who: A, idea })).reason, 'warming');
    assert.equal((await press('a-1', { who: A, idea, make: false })).reason, 'warming');
    go(); await new Promise((r) => setTimeout(r, 30));
    assert.equal((await press('a-1', { who: A, idea, make: false })).ok, true); assert.equal(calls, 1);
  });
  it('아이디어에 적은 영문 이름을 되쓴 초안을 버리지 않고, 저장된 것도 다시 준다', async () => {
    const body = text.replace('기존 방식과의 차이', 'Blender 모형과의 차이');
    reply = () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: body }] } }] }) });
    const idea = 'Blender로 만든 감귤 모형';
    assert.equal((await press('a-1', { who: A, idea })).ok, true);
    assert.equal((await press('a-1', { who: A, idea })).ok, true); assert.equal(calls, 1);
  });
  it('서버를 다시 켜도 오늘 쓴 횟수를 잊지 않고, 파일에 주소나 기기 이름을 남기지 않는다', async () => {
    for (let i = 0; i < 3; i++) await press(`a-${i}`, { who: A });
    await off(); await boot();
    assert.equal((await press('a-7', { who: A })).reason, 'person_cap');
    const saved = readFileSync(join(dir, '_day.json'), 'utf8');
    assert.ok(!saved.includes(A) && !saved.includes('1.1.1.1'));
  });
});
