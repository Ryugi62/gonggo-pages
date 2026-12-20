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
