import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.mjs';
import { createStore } from '../src/store.mjs';
import { validateChatUrl } from '../src/validate.mjs';

// SPEC §51 — 팀 매칭 API: 프로필 → 모집 → 후보 순위 → 요청·수락 → 수락 뒤에만 링크, 차단·신고·삭제.
const hex = (n) => n.toString(16).padStart(32, '0');
const T = { a: hex(0xa1), b: hex(0xb2), c: hex(0xc3), d: hex(0xd4), e: hex(0xe5) };
const OPEN = (x) => `https://open.kakao.com/o/${x}`;
const cid = (nick) => 'c' + Buffer.from(nick).toString('hex').slice(0, 20);

let srv, base, clock, dir;
async function call(method, path, token, body) {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { 'x-team-token': token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* 비 JSON */ }
  return { status: r.status, json, text, headers: r.headers };
}
const profile = (nick, fields, extra = {}) => ({ nickname: nick, fields, awards: [], bio: '같이 해요', chatUrl: OPEN(cid(nick)), consent: true, ...extra });

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'team-'));
  clock = { now: Date.parse('2026-12-02T03:00:00Z') };
  const store = createStore(join(dir, 'team.json'));
  const app = createApp({ store, now: () => clock.now });
  srv = createServer(app);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => new Promise((r) => srv.close(r)));

describe('입력 검증', () => {
  it('오픈채팅 링크는 https://open.kakao.com/o|me/<id> 만', () => {
    assert.equal(validateChatUrl(OPEN('abc123')), OPEN('abc123'));
    for (const bad of ['http://open.kakao.com/o/abc123', 'https://open.kakao.com.evil.com/o/abc123', 'https://evil.com/open.kakao.com/o/abc123',
      'https://open.kakao.com/o/abc123?x=1', 'https://user@open.kakao.com/o/abc123', 'javascript:alert(1)', 'https://open.kakao.com/', 'https://open.kakao.com/o/<b>', '']) {
      assert.equal(validateChatUrl(bad), null, bad);
    }
  });
  it('토큰 없음·형식 오류는 401', async () => {
    assert.equal((await call('GET', '/api/team/profile')).status, 401);
    assert.equal((await call('GET', '/api/team/profile', 'short')).status, 401);
  });
  it('동의 없으면 등록 거절, 성별·학교·연락처 칸은 받지 않는다', async () => {
    assert.equal((await call('POST', '/api/team/profile', T.a, profile('가나', ['개발'], { consent: false }))).status, 400);
    const r = await call('POST', '/api/team/profile', T.a, profile('가나', ['개발'], { gender: '여', school: '창원대', phone: '010', realName: '홍길동' }));
    assert.equal(r.status, 400);
    assert.match(r.json.error.message, /받지 않는 항목/);
  });
  it('길이 상한·분야 목록·HTML 문자 거절', async () => {
    const bad = [profile('가', ['개발']), profile('열두글자가넘는닉네임입니다네', ['개발']), profile('가나다', ['없는분야']), profile('가나다', []),
      profile('가나다', ['개발'], { bio: 'x'.repeat(61) }), profile('<b>가나', ['개발']), profile('가나다', ['개발'], { bio: '<script>x</script>' }),
      profile('가나다', ['개발'], { chatUrl: 'https://evil.com/x' }), profile('가나다', ['개발'], { awards: Array(4).fill({ title: '상', field: '개발' }) }),
      profile('가나다', ['개발'], { awards: [{ title: 'y'.repeat(41), field: '개발' }] })];
    for (const b of bad) assert.equal((await call('POST', '/api/team/profile', T.a, b)).status, 400, JSON.stringify(b).slice(0, 80));
  });
  it('본문 4KB 초과는 413', async () => {
    const r = await call('POST', '/api/team/profile', T.a, profile('가나다', ['개발'], { bio: 'x'.repeat(5000) }));
    assert.equal(r.status, 413);
  });
});

describe('핵심 흐름 — 요청 → 수락 → 링크 공개', () => {
  let ida, idb, idc, reqId;
  it('프로필 3개 등록 · 서버엔 토큰 해시만', async () => {
    const a = await call('POST', '/api/team/profile', T.a, profile('모집자', ['기획'], { awards: [{ title: '해커톤 대상', field: '기획' }] }));
    assert.equal(a.status, 200); ida = a.json.id;
    const b = await call('POST', '/api/team/profile', T.b, profile('개발왕', ['개발', '데이터'], { awards: [{ title: 'AI 공모전 장려', field: '개발' }, { title: '데이터 경진', field: '데이터' }] }));
    idb = b.json.id;
    const c = await call('POST', '/api/team/profile', T.c, profile('디자이너', ['디자인']));
    idc = c.json.id;
    const raw = readFileSync(join(dir, 'team.json'), 'utf8');
    for (const t of Object.values(T)) assert.ok(!raw.includes(t), '토큰 원문이 파일에 있다');
    assert.ok(!existsSync(join(dir, 'team.json.tmp')));
  });
  it('내 프로필 조회에는 내 링크가 보인다', async () => {
    const r = await call('GET', '/api/team/profile', T.b);
    assert.equal(r.json.profile.chatUrl, OPEN(cid('개발왕')));
  });
  it('모집 없이 후보를 부르면 409, 모집 만들면 필요 분야 순위(core rankCandidates)', async () => {
    assert.equal((await call('GET', '/api/team/candidates', T.a)).status, 409);
    assert.equal((await call('POST', '/api/team/recruit', T.a, { needFields: [] })).status, 400);
    assert.equal((await call('POST', '/api/team/recruit', T.a, { needFields: ['개발', '디자인'], title: '해커톤 팀원' })).status, 200);
    const r = await call('GET', '/api/team/candidates', T.a);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.candidates.map((x) => x.nickname), ['개발왕', '디자이너']); // 자기기재 수상 있는 쪽이 앞
    assert.ok(r.json.candidates[0].why.some((w) => w.includes('자기기재')));
  });
  it('후보 목록에는 오픈채팅 링크·토큰 해시가 없다', async () => {
    const r = await call('GET', '/api/team/candidates', T.a);
    assert.ok(!r.text.includes('open.kakao.com'));
    assert.ok(!/"th"|tokenHash|chatUrl/.test(r.text));
  });
  it('요청 보내기 — 중복 409, 자기 자신 400', async () => {
    const r = await call('POST', '/api/team/requests', T.a, { toId: idb, message: '같이 해요' });
    assert.equal(r.status, 200); reqId = r.json.id;
    assert.equal((await call('POST', '/api/team/requests', T.a, { toId: idb })).status, 409);
    assert.equal((await call('POST', '/api/team/requests', T.a, { toId: ida })).status, 400);
    assert.equal((await call('POST', '/api/team/requests', T.a, { toId: 'p000000000000' })).status, 404);
  });
  it('수락 전: 양쪽 어디에도 링크가 없다', async () => {
    const out = await call('GET', '/api/team/requests?box=out', T.a);
    const inn = await call('GET', '/api/team/requests?box=in', T.b);
    assert.equal(out.json.requests[0].state, 'pending');
    assert.equal(inn.json.requests[0].peer.nickname, '모집자');
    assert.ok(!out.text.includes('open.kakao.com') && !inn.text.includes('open.kakao.com'));
    const cand = await call('GET', '/api/team/candidates', T.a);
    assert.equal(cand.json.candidates.find((x) => x.id === idb).requestState, 'pending');
    assert.match(cand.json.candidates.find((x) => x.id === idb).requestId, /^r[0-9a-f]{12}$/);   // 후보 카드에서 바로 취소
  });
  it('받는 사람이 아닌 쪽은 수락할 수 없다(404)', async () => {
    assert.equal((await call('POST', `/api/team/requests/${reqId}/accept`, T.a)).status, 404);
    assert.equal((await call('POST', `/api/team/requests/${reqId}/accept`, T.c)).status, 404);
  });
  it('수락하면 그때부터 서로의 링크가 보인다', async () => {
    const r = await call('POST', `/api/team/requests/${reqId}/accept`, T.b);
    assert.equal(r.status, 200);
    assert.equal(r.json.peer.chatUrl, OPEN(cid('모집자')));
    const out = await call('GET', '/api/team/requests?box=out', T.a);
    assert.equal(out.json.requests[0].state, 'accepted');
    assert.equal(out.json.requests[0].peer.chatUrl, OPEN(cid('개발왕')));
    // 후보 카드에서도 바로 오픈채팅으로(검수 r14 3순위) — 수락된 쌍에만
    const cand = await call('GET', '/api/team/candidates', T.a);
    assert.equal(cand.json.candidates.find((x) => x.id === idb).chatUrl, OPEN(cid('개발왕')));
    assert.equal((await call('POST', `/api/team/requests/${reqId}/accept`, T.b)).status, 409);
  });
  it('보낸 사람은 답하기 전 요청을 취소할 수 있다(받은 쪽에서도 사라짐) — 남이 취소하거나 답한 뒤 취소는 안 된다', async () => {
    const r = await call('POST', '/api/team/requests', T.a, { toId: idc });
    assert.equal((await call('POST', `/api/team/requests/${r.json.id}/cancel`, T.c)).status, 404);
    const c = await call('POST', `/api/team/requests/${r.json.id}/cancel`, T.a);
    assert.equal(c.status, 200);
    const inn = await call('GET', '/api/team/requests?box=in', T.c);
    assert.ok(!inn.json.requests.some((x) => x.id === r.json.id));
    const cand = await call('GET', '/api/team/candidates', T.a);
    assert.equal(cand.json.candidates.find((x) => x.id === idc).requestState, null);
    assert.equal((await call('POST', `/api/team/requests/${reqId}/cancel`, T.a)).status, 409);
  });
  it('거절하면 링크는 끝까지 안 나온다', async () => {
    const r = await call('POST', '/api/team/requests', T.a, { toId: idc });
    const d = await call('POST', `/api/team/requests/${r.json.id}/decline`, T.c);
    assert.equal(d.status, 200);
    const out = await call('GET', '/api/team/requests?box=out', T.a);
    const row = out.json.requests.find((x) => x.id === r.json.id);
    assert.equal(row.state, 'declined');
    assert.ok(!JSON.stringify(row).includes('open.kakao.com'));
  });
});

describe('차단·신고·삭제', () => {
  let ids = {};
  before(async () => {
    for (const k of ['d', 'e']) ids[k] = (await call('POST', '/api/team/profile', T[k], profile(k === 'd' ? '차단당할' : '신고대상', ['영상']))).json.id;
    await call('POST', '/api/team/recruit', T.d, { needFields: ['영상'] });
  });
  it('차단은 서로 숨김 — 후보에서 양쪽 다 사라지고 요청 불가', async () => {
    const before = await call('GET', '/api/team/candidates', T.d);
    assert.ok(before.json.candidates.some((x) => x.id === ids.e));
    await call('POST', '/api/team/recruit', T.e, { needFields: ['영상'] });
    assert.equal((await call('POST', '/api/team/blocks', T.d, { targetId: ids.e })).status, 200);
    assert.ok(!(await call('GET', '/api/team/candidates', T.d)).json.candidates.some((x) => x.id === ids.e));
    assert.ok(!(await call('GET', '/api/team/candidates', T.e)).json.candidates.some((x) => x.id === ids.d));
    assert.equal((await call('POST', '/api/team/requests', T.e, { toId: ids.d })).status, 404);
    assert.equal((await call('DELETE', `/api/team/blocks/${ids.e}`, T.d)).status, 200);
    assert.ok((await call('GET', '/api/team/candidates', T.e)).json.candidates.some((x) => x.id === ids.d));
  });
  it('신고 사유 저장, 같은 사람 중복 신고는 1건, 서로 다른 3명이면 목록에서 숨김', async () => {
    const reporters = [hex(0x71), hex(0x72), hex(0x73)];
    for (const [i, t] of reporters.entries()) {
      await call('POST', '/api/team/profile', t, profile('신고자' + i, ['기획']));
      await call('POST', '/api/team/recruit', t, { needFields: ['영상'] });
      assert.ok((await call('GET', '/api/team/candidates', t)).json.candidates.some((x) => x.id === ids.e), `${i}번째 신고 전에는 보인다`);
      const r = await call('POST', '/api/team/reports', t, { targetId: ids.e, reason: '스팸·광고', detail: '광고만 보내요' });
      assert.equal(r.status, 200);
      if (i === 0) assert.equal((await call('POST', '/api/team/reports', t, { targetId: ids.e, reason: '기타' })).status, 409);
    }
    const store = JSON.parse(readFileSync(join(dir, 'team.json'), 'utf8'));
    assert.equal(store.reports.filter((x) => x.target === ids.e).length, 3);
    assert.equal(store.reports[0].reason, '스팸·광고');
    assert.ok(!(await call('GET', '/api/team/candidates', T.d)).json.candidates.some((x) => x.id === ids.e), '3건 이상이면 모두에게 숨김');
    assert.equal((await call('POST', '/api/team/reports', T.d, { targetId: ids.e, reason: '없는사유' })).status, 400);
  });
  it('삭제는 즉시 — 프로필·모집·요청이 사라지고 다시 조회하면 200 {profile:null}', async () => {
    const d = await call('DELETE', '/api/team/profile', T.b);
    assert.equal(d.status, 200);
    const gone = await call('GET', '/api/team/profile', T.b);   // 프로필 없음은 정상 상태 — 404가 아니라 200 {profile:null}
    assert.equal(gone.status, 200);
    assert.equal(gone.json.profile, null);
    const raw = JSON.parse(readFileSync(join(dir, 'team.json'), 'utf8'));
    assert.ok(!Object.values(raw.profiles).some((p) => p.nickname === '개발왕'));
    assert.ok(!Object.values(raw.requests).some((r) => r.toId === ids.b || r.fromId === ids.b));
    assert.ok(!(await call('GET', '/api/team/requests?box=out', T.a)).text.includes('open.kakao.com'));
  });
});

describe('남용 방지', () => {
  it('토큰당 하루 요청 20건, 다음 날 풀림', async () => {
    const tk = hex(0x900);
    await call('POST', '/api/team/profile', tk, profile('요청왕', ['기획']));
    await call('POST', '/api/team/recruit', tk, { needFields: ['마케팅'] });
    const targets = [];
    for (let i = 0; i < 22; i++) targets.push((await call('POST', '/api/team/profile', hex(0x1000 + i), profile('대상' + i, ['마케팅']))).json.id);
    for (let i = 0; i < 20; i++) assert.equal((await call('POST', '/api/team/requests', tk, { toId: targets[i] })).status, 200, `#${i}`);
    assert.equal((await call('POST', '/api/team/requests', tk, { toId: targets[20] })).status, 429);
    clock.now += 24 * 3600 * 1000;
    assert.equal((await call('POST', '/api/team/requests', tk, { toId: targets[20] })).status, 200);
  });
  it('알 수 없는 경로 404, 보안 헤더', async () => {
    const r = await call('GET', '/api/team/nope', T.a);
    assert.equal(r.status, 404);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  });
  it('health는 토큰 없이', async () => { assert.equal((await call('GET', '/api/team/health')).json.ok, true); });
});

describe('vendor 순위 모듈은 core 원본과 같다', () => {
  it('team.ts 동일(core가 옆에 있을 때)', () => {
    const core = join(process.env.HOME ?? '', 'dev/gonggokok/packages/core/src/domain/team.ts');
    if (!existsSync(core)) return;
    assert.equal(readFileSync(new URL('../vendor/team.ts', import.meta.url), 'utf8'), readFileSync(core, 'utf8'));
  });
});
