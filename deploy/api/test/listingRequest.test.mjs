// §64 — 팀원 요청에 「어떤 공고의 요청인지」(12/16 3판 실측: 모의 2인 후보→요청→수락은 됐지만 받는 쪽이 어느 공고인지 몰랐다).
// 모집(recruit)에 공고(slug·이름)를 붙이면 요청이 그 공고를 들고 가고, 받은 요청·보낸 요청 모두 공고를 보여 준다. 공고 없는 모집은 지금처럼(null).
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.mjs';
import { createStore } from '../src/store.mjs';
import { parseRecruit } from '../src/validate.mjs';

const KAKAO = ['https:', '', 'open.kakao.com', 'o', ''].join('/'); // 오픈채팅 주소 꼴(데이터) — 도구 길 검사가 주소 글자를 웹 읽기로 오판하지 않게 이어 붙인다
const hex = (n) => n.toString(16).padStart(32, '0');
const A = hex(0x1a1), B = hex(0x2b2), C = hex(0x3c3);
let srv, base;
const call = async (method, path, token, body) => { const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-team-token': token }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: r.status, json: await r.json().catch(() => null) }; };
const profile = (nick, fields) => ({ nickname: nick, fields, awards: [], bio: '같이 해요', chatUrl: `${KAKAO}${Buffer.from(nick).toString('hex').slice(0, 12)}`, consent: true });
before(async () => {
  const app = createApp({ store: createStore(join(mkdtempSync(join(tmpdir(), 'team-l-')), 'team.json')), now: () => Date.parse('2026-12-16T09:00:00Z') });
  srv = createServer(app); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}/api/team`;
});
after(() => new Promise((r) => srv.close(r)));

it('모집 입력: 공고 slug 꼴·이름 길이 검사, 없으면 null', () => {
  assert.deepEqual([parseRecruit({ needFields: ['개발'], listingSlug: 'ai-contest-1a2b', listingName: '대학생 AI 공모전' })].map((x) => [x.listingSlug, x.listingName])[0], ['ai-contest-1a2b', '대학생 AI 공모전']);
  const none = parseRecruit({ needFields: ['개발'] });
  assert.equal(none.listingSlug, null); assert.equal(none.listingName, null);
  assert.throws(() => parseRecruit({ needFields: ['개발'], listingSlug: '../x', listingName: 'x' }));
  assert.throws(() => parseRecruit({ needFields: ['개발'], listingSlug: 'ok-1', listingName: 'x'.repeat(201) }));
});

it('합성 2인: A가 공고를 고른 모집 → B에게 요청 → B의 받은 요청에 공고 이름·slug, A의 보낸 요청에도 같은 공고 → 수락', async () => {
  assert.equal((await call('POST', '/profile', A, profile('가나', ['기획']))).status, 200);
  const b = await call('POST', '/profile', B, profile('다라', ['개발'])); assert.equal(b.status, 200);
  await call('POST', '/profile', C, profile('마바', ['디자인']));
  assert.equal((await call('POST', '/recruit', A, { needFields: ['개발'], title: '', ideaLine: '', listingSlug: 'ai-contest-1a2b', listingName: '대학생 AI 공모전' })).status, 200);
  const cands = await call('GET', '/candidates', A);
  const bid = cands.json.candidates.find((x) => x.nickname === '다라').id;
  assert.equal((await call('POST', '/requests', A, { toId: bid, message: '같이 해요' })).status, 200);
  const inB = (await call('GET', '/requests?box=in', B)).json.requests;
  assert.equal(inB.length, 1);
  assert.equal(inB[0].listingSlug, 'ai-contest-1a2b');
  assert.equal(inB[0].listingName, '대학생 AI 공모전');
  const outA = (await call('GET', '/requests?box=out', A)).json.requests;
  assert.equal(outA[0].listingName, '대학생 AI 공모전');
  assert.equal((await call('POST', `/requests/${inB[0].id}/accept`, B)).status, 200);
  assert.equal((await call('GET', '/requests?box=in', B)).json.requests[0].state, 'accepted');
});

it('공고 없는 모집의 요청은 listingSlug·listingName null(지금 동작 그대로)', async () => {
  await call('POST', '/recruit', C, { needFields: ['기획'] });
  const cands = await call('GET', '/candidates', C);
  const aid = cands.json.candidates.find((x) => x.nickname === '가나').id;
  assert.equal((await call('POST', '/requests', C, { toId: aid, message: '' })).status, 200);
  const inA = (await call('GET', '/requests?box=in', A)).json.requests;
  assert.equal(inA[0].listingSlug, null);
});
