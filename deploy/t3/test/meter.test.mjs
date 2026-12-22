import test from 'node:test'; import assert from 'node:assert/strict';
import { scanNew, allow } from '../src/meter.mjs';
const fake = (files) => ({ readdir: () => Object.keys(files), stat: (p) => ({ mtimeMs: files[p.split('/').pop()] }) });
test('새 파일만 이벤트, 오래된 것·비 JSON 제외, since 갱신', () => {
  const f = fake({ 'a-1.json': 100, 'b-2.json': 300, 'c.txt': 999, 'd-3.json': 200 });
  const r = scanNew('/x', 150, f.readdir, f.stat);
  assert.deepEqual(r.events.map((e) => e.key), ['draft:d-3', 'draft:b-2']);
  assert.equal(r.since, 300);
});
test('디렉터리 없으면 빈 목록', () => { const r = scanNew('/nope', 5, () => { throw new Error('x'); }); assert.deepEqual(r, { events: [], since: 5 }); });
test('하루 상한', () => { const s = {}; const t = Date.UTC(2026, 11, 20, 3); assert.ok(allow(s, t, 2)); assert.ok(allow(s, t, 2)); assert.ok(!allow(s, t, 2)); assert.ok(allow(s, t + 86400e3, 2)); });
import { renderDashboard } from '../src/meter.mjs';
test('대시보드: 쓰기 수·소비 크레딧·DID를 보이고 키는 절대 안 담는다', () => {
  const h = renderDashboard({ did: 'did:t3n:abc', written: 26, failed: 0, today: 6, lastWriteAt: '2026-12-20T21:48:44Z', balance: 17517240085, startBalance: 19369309600 }, { env: 'sandbox' });
  assert.match(h, /26/); assert.match(h, /did:t3n:abc/); assert.match(h, /1,852,069,515/);
  assert.ok(!/KEY|0x[0-9a-f]{40,}/i.test(h));
});
test('대시보드: 시작 잔액 없으면 소비 칸은 「측정 전」', () => {
  assert.match(renderDashboard({ written: 0, balance: null }, {}), /측정 전/);
});
test('대시보드: 자동 접속·자체 시험 포함을 밝히고 사용자 수로 읽히지 않게 한다', () => {
  const h = renderDashboard({ written: 242 }, {});
  assert.match(h, /not a user count/i); assert.match(h, /crawlers/i); assert.match(h, /our own tests/i);
  assert.ok(!/real credit-consuming/i.test(h));
});
import { noCredit, shouldTry } from '../src/meter.mjs';
const NC = 'InsufficientCredit (account=e5, required=10000000000, available=0)';
test('크레딧 0이면 다시 쓰기를 시도하지 않고, 채워지면 다시 시도한다', () => {
  assert.ok(noCredit(NC)); assert.ok(!noCredit('fetch failed')); assert.ok(!noCredit(null));
  assert.equal(shouldTry({ lastError: NC }, 0), false);
  assert.equal(shouldTry({ lastError: NC }, null), false);
  assert.equal(shouldTry({ lastError: NC }, 5e9), true);
  assert.equal(shouldTry({ lastError: null }, 0), true);
  assert.equal(shouldTry({ lastError: 'fetch failed' }, null), true);
});
test('대시보드: 크레딧이 바닥나면 멈춤·기다리는 초안·실패 수의 뜻을 적는다', () => {
  const h = renderDashboard({ written: 276, failed: 53, queued: 1, balance: 0, startBalance: 19369309600, lastError: NC }, {});
  assert.match(h, /credit is used up/i); assert.match(h, /will not go up/i); assert.match(h, /Drafts waiting[^]*?<td>1</); assert.match(h, /include retries/i);
  assert.ok(!/credit is used up/i.test(renderDashboard({ written: 5, balance: 7e9, lastError: null }, {})));
});
