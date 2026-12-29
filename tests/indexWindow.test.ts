import { test } from 'vitest';
import assert from 'node:assert/strict';
import { splitIndex, nextLimit } from '../src/domain/indexWindow.ts';
const all = [1,2,3,4,5,6,7];
test('모레까지 접는 조건',()=>{
 assert.deepEqual(splitIndex(all,x=>x<=2,true),{soon:[1,2],main:[3,4,5,6,7]});
 assert.deepEqual(splitIndex(all,x=>x<=3,true),{soon:[],main:all});
 assert.deepEqual(splitIndex(all,x=>x<=2,false),{soon:[],main:all});
 assert.deepEqual(splitIndex([],()=>true,true),{soon:[],main:[]});
});
test('목록 자동과 직접 더 보기',()=>{
 assert.deepEqual([30,60,90,190].map(n=>nextLimit(n,'scroll')),[60,90,90,190]);
 assert.equal(nextLimit(30,'button'),130); assert.equal(nextLimit(90,'button'),190);
});
