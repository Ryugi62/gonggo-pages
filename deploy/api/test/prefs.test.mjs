import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.mjs';
import { createStore } from '../src/store.mjs';

// SPEC §52 빈칸 2·3 — 팀 선택 조건(prefs)·아이디어 한 줄(recruit.ideaLine). 수상 순위가 먼저, 조건은 같은 점수 안에서만.
const hex = (n) => n.toString(16).padStart(32, '0');
const T = { a: hex(0x1a), b: hex(0x1b), c: hex(0x1c), d: hex(0x1d) };
const OPEN = (x) => `https://open.kakao.com/o/${x}`;
let srv, base, dir;
async function call(method, path, token, body) {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { 'x-team-token': token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* 비 JSON */ }
  return { status: r.status, json, text };
}
const profile = (nick, fields, extra = {}) => ({ nickname: nick, fields, awards: [], bio: '같이 해요', chatUrl: OPEN('c' + Buffer.from(nick).toString('hex').slice(0, 20)), consent: true, ...extra });
const who = async (t) => (await call('GET', '/api/team/profile', t)).json.profile;

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'prefs-'));
  srv = createServer(createApp({ store: createStore(join(dir, 'team.json')), now: () => Date.parse('2026-12-02T03:00:00Z') }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => new Promise((r) => srv.close(r)));

describe('prefs 저장 — 모르는 필드는 버리고 성별은 genderPublic일 때만', () => {
  it('값이 어긋나면 null로, 모르는 키는 버린다', async () => {
    const r = await call('POST', '/api/team/profile', T.a, profile('가나다', ['개발'], { prefs: { meet: '대면', region: '경남', grade: '3학년', mix: '섞어서', gender: '여', genderPublic: false, school: '창원대', x: 1 } }));
    assert.equal(r.status, 200);
    const p = (await who(T.a)).prefs;
    assert.deepEqual(p, { meet: '대면', region: '경남', grade: '3학년', mix: '섞어서', gender: null, genderPublic: false });
    assert.ok(!JSON.stringify(p).includes('창원대'));
  });
  it('성별은 동의(genderPublic)와 함께일 때만 저장, 끄면 지운다', async () => {
    await call('POST', '/api/team/profile', T.a, profile('가나다', ['개발'], { prefs: { gender: '여', genderPublic: true } }));
    assert.deepEqual([(await who(T.a)).prefs.gender, (await who(T.a)).prefs.genderPublic], ['여', true]);
    await call('POST', '/api/team/profile', T.a, profile('가나다', ['개발'], { prefs: { meet: '온라인' } }));
    assert.deepEqual([(await who(T.a)).prefs.gender, (await who(T.a)).prefs.genderPublic], [null, false]);
  });
  it('잘못된 지역·학년은 null', async () => {
    await call('POST', '/api/team/profile', T.a, profile('가나다', ['개발'], { prefs: { region: '화성', grade: '5학년', meet: '아무데나' } }));
    assert.deepEqual((await who(T.a)).prefs, { meet: null, region: null, grade: null, mix: null, gender: null, genderPublic: false });
  });
  it('prefs가 없으면 빈 조건', async () => {
    await call('POST', '/api/team/profile', T.b, profile('나다라', ['디자인']));
    assert.deepEqual((await who(T.b)).prefs, { meet: null, region: null, grade: null, mix: null, gender: null, genderPublic: false });
  });
  it('prefs가 객체가 아니면 400이 아니라 빈 조건', async () => {
    assert.equal((await call('POST', '/api/team/profile', T.b, profile('나다라', ['디자인'], { prefs: 'x' }))).status, 200);
  });
});

describe('아이디어 한 줄 recruit.ideaLine', () => {
  it('60자까지 저장, 61자는 400, 비워도 된다', async () => {
    await call('POST', '/api/team/profile', T.a, profile('가나다', ['개발']));
    const ok = await call('POST', '/api/team/recruit', T.a, { needFields: ['디자인'], title: '해커톤 팀', ideaLine: '가'.repeat(60) });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.recruit.ideaLine.length, 60);
    assert.equal((await call('POST', '/api/team/recruit', T.a, { needFields: ['디자인'], ideaLine: '가'.repeat(61) })).status, 400);
    const empty = await call('POST', '/api/team/recruit', T.a, { needFields: ['디자인'] });
    assert.equal(empty.json.recruit.ideaLine, '');
  });
  it('< > 문자는 거절', async () => {
    assert.equal((await call('POST', '/api/team/recruit', T.a, { needFields: ['디자인'], ideaLine: '<b>x' })).status, 400);
  });
});

describe('후보 정렬 — 수상 순위 먼저, 같은 점수 안에서만 조건', () => {
  let ids = {};
  before(async () => {
    // 모집자 a: 경남·대면. 후보: 수상 있는 서울 b(점수 높음), 수상 없는 경남 c·d(점수 같음)
    await call('POST', '/api/team/profile', T.a, profile('모집자', ['개발'], { prefs: { meet: '대면', region: '경남', mix: '섞어서', gender: '남', genderPublic: true } }));
    await call('POST', '/api/team/profile', T.b, profile('수상자', ['디자인'], { awards: [{ title: '대상', field: '디자인' }], prefs: { meet: '온라인', region: '서울' } }));
    await call('POST', '/api/team/profile', T.c, profile('경남맞음', ['디자인'], { prefs: { meet: '대면', region: '경남', gender: '여', genderPublic: true } }));
    await call('POST', '/api/team/profile', T.d, profile('서울맞음', ['디자인'], { prefs: { meet: '온라인', region: '서울', gender: '여', genderPublic: false } }));
    for (const [k, t] of Object.entries(T)) ids[k] = (await who(t)).id;
    await call('POST', '/api/team/recruit', T.a, { needFields: ['디자인'], title: '모집', ideaLine: '지역 소상공인 가격 비교' });
  });
  it('수상이 있는 후보가 조건 맞는 후보보다 앞', async () => {
    const r = await call('GET', '/api/team/candidates', T.a);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.candidates.map((c) => c.nickname), ['수상자', '경남맞음', '서울맞음']);
  });
  it('같은 점수 안에서는 조건 맞음이 앞이고 why에 같은 지역이 붙는다', async () => {
    const c = (await call('GET', '/api/team/candidates', T.a)).json.candidates;
    assert.ok(c[1].why.some((w) => w.includes('같은 지역(경남)')));
    assert.ok(!c[2].why.some((w) => w.includes('같은 지역')));
  });
  it('카드에 publicPrefs 칩 — 비공개 성별은 안 나온다', async () => {
    const c = (await call('GET', '/api/team/candidates', T.a)).json.candidates;
    const by = Object.fromEntries(c.map((x) => [x.nickname, x.publicPrefs]));
    assert.deepEqual(by['수상자'], ['온라인', '서울']);
    assert.ok(by['경남맞음'].includes('여'), '성비 선호를 고른 상대(a)에겐 공개 성별이 보인다');
    assert.ok(!by['서울맞음'].includes('여'));
    assert.ok(!JSON.stringify(c).includes('"gender"'), '성별 원값은 응답에 없다');
  });
  it('성비 선호가 없는 사람에게는 성별 칩도 안 보인다', async () => {
    await call('POST', '/api/team/recruit', T.c, { needFields: ['개발'], title: 'c모집' });
    const c = (await call('GET', '/api/team/candidates', T.c)).json.candidates;
    const a = c.find((x) => x.nickname === '모집자');
    assert.ok(a && !a.publicPrefs.includes('남'));
  });
  it('후보 응답의 recruit과 받은 요청에 ideaLine이 보인다', async () => {
    const r = await call('GET', '/api/team/candidates', T.a);
    assert.equal(r.json.recruit.ideaLine, '지역 소상공인 가격 비교');
    await call('POST', '/api/team/requests', T.a, { toId: ids.c, message: '같이 해요' });
    const box = (await call('GET', '/api/team/requests?box=in', T.c)).json.requests[0];
    assert.equal(box.ideaLine, '지역 소상공인 가격 비교');
    assert.ok(Array.isArray(box.peer.publicPrefs));
  });
});

describe('vendor 모듈은 core 원본과 같다', () => {
  for (const f of ['team.ts', 'conditions.ts', 'listing.ts']) {
    it(`${f} 동일(core가 옆에 있을 때)`, () => {
      const core = join(process.env.HOME ?? '', 'dev/gonggokok/packages/core/src/domain', f);
      if (!existsSync(core)) return;
      assert.equal(readFileSync(new URL(`../vendor/${f}`, import.meta.url), 'utf8'), readFileSync(core, 'utf8'));
    });
  }
});
