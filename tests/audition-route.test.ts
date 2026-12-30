import {test} from "vitest";
import assert from 'node:assert/strict';
import {isAudition} from '../src/domain/topic.ts';
import {isAudition as core} from '@gonggokok/core';
for(const name of ['다이 캐스팅','자이언트캐스팅 부품','자이언트 캐스팅','오디션 장학생 모집','영화 캐스팅','여배우 모집','다이캐스팅 회사 광고 오디션']) test(name,()=>{
  const expected=/영화|여배우|광고/.test(name);
  assert.equal(isAudition({name}),expected); assert.equal(core({name}),expected);
});
