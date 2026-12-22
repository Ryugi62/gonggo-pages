// §66 — 매일 회차가 사이트와 함께 올린 목록을 서버가 재시작 없이 다시 읽는다(12/22: 새 공고에서 팀 모집·초안이 안 되던 것)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, utimesSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { liveData } from '../src/liveData.mjs';

const put = (f, v, sec) => { writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v)); utimesSync(f, sec, sec); };
const row = (slug) => ({ slug, name: slug, deadline: '2027-01-31', deadlineTime: null });
const setup = () => {
  const d = mkdtempSync(join(tmpdir(), 'live-'));
  const p = { live: { inputs: join(d, 'draft-input.json'), catalog: join(d, 'team-catalog.json') }, baked: { inputs: join(d, 'b-in.json'), catalog: join(d, 'b-cat.json') } };
  put(p.baked.inputs, { old: { l: { name: 'old' } } }, 1000); put(p.baked.catalog, [row('old')], 1000);
  return p;
};
test('회차가 올린 목록이 있으면 그것을, 없으면 이미지에 든 목록을 쓴다', () => {
  const p = setup();
  const a = liveData(p); assert.ok(a.inputs.old); assert.ok(a.catalog.has('old'));
  put(p.live.inputs, { neu: { l: { name: 'neu' } } }, 2000); put(p.live.catalog, [row('neu')], 2000);
  const b = liveData(p); assert.ok(b.inputs.neu); assert.ok(b.catalog.has('neu')); assert.ok(!b.inputs.old);
});
test('파일이 바뀌면 같은 객체의 내용이 바뀐다 — 재시작 없음, 안 바뀌면 다시 읽지 않는다', () => {
  const p = setup(); const a = liveData(p); const { inputs, catalog } = a;
  put(p.live.inputs, { neu: { l: { name: 'neu' } } }, 2000); put(p.live.catalog, [row('neu')], 2000);
  assert.equal(a.refresh(), true); assert.ok(inputs.neu && !inputs.old); assert.ok(catalog.has('neu') && !catalog.has('old'));
  assert.equal(a.refresh(), false);
});
test('깨졌거나 비었거나 둘의 공고가 다르면 옛 목록을 지킨다', () => {
  const p = setup(); const a = liveData(p);
  put(p.live.inputs, '{"neu":', 2000); put(p.live.catalog, [row('neu')], 2000); assert.equal(a.refresh(), false); assert.ok(a.inputs.old);
  put(p.live.inputs, {}, 3000); put(p.live.catalog, [], 3000); assert.equal(a.refresh(), false); assert.ok(a.catalog.has('old'));
  put(p.live.inputs, { neu: { l: { name: 'neu' } } }, 4000); put(p.live.catalog, [row('other')], 4000); assert.equal(a.refresh(), false); assert.ok(a.inputs.old);
  put(p.live.catalog, [row('neu')], 5000); assert.equal(a.refresh(), true); assert.ok(a.catalog.has('neu')); // 두 파일이 다 도착하면 바뀐다
  rmSync(p.live.inputs); assert.equal(a.refresh(), false); assert.ok(a.inputs.neu); // 지워져도 지금 것을 지킨다
});
test('팀 서버는 목록을 Map 그대로 받아 바뀐 공고를 바로 본다', async () => {
  const { createApp } = await import('../src/app.mjs');
  const { createServer } = await import('node:http');
  const catalog = new Map();
  const db = { profiles: {}, requests: {}, reports: [], blocks: [], daily: {}, posts: {} };
  const s = createServer(createApp({ store: { db, save() {} }, listings: catalog })); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const u = `http://127.0.0.1:${s.address().port}/api/team/board/counts`;
  try { assert.equal((await fetch(u)).status, 503); catalog.set('neu', row('neu')); assert.equal((await fetch(u)).status, 200); } finally { s.close(); }
});
