import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('API만 복사해도 초안의 공개 공고와 모집 기한 자료가 맞는다',()=>{
  const read = file => JSON.parse(readFileSync(new URL('../data/'+file, import.meta.url)));
  const draft = read('draft-input.json'), rows=read('team-catalog.json');
  assert.ok(rows.length>0);
  assert.deepEqual(rows.map(r=>r.slug).sort(), Object.keys(draft).sort());
  for(const r of rows) {
    assert.deepEqual(Object.keys(r).sort(),['deadline','deadlineTime','name','slug']);
    assert.equal(r.name,draft[r.slug].l.name);
  }
});
