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
import { isStartup } from '../src/domain/supportTopic.ts';
import * as win from '../src/domain/indexWindow.ts';
import type { PublicListing } from '../src/domain/listing.ts';
test('대학생 묶음에 있는 대표만 고르고 원본과 다른 대상은 보존',()=>{
 const rows=['a','b'].map(slug=>({slug,category:'공모전',tags:['대학생','청년']} as PublicListing));
 const out=win.categoryFilterRows(rows,new Set(['b']));
 assert.deepEqual(out.map(l=>l.tags),[['청년'],['대학생','청년']]);
 assert.equal(rows[0]!.tags.length,2);
});
test('창업을 돕는 기관 모집과 기관이 창업팀을 모집하는 글 구별',()=>{
 for(const role of ['협업기관','협력 기관','운영기관','수행 기관','공급기업','운영사','지원기관','협업 기관']){
 for(const term of ['모집','선정','공모']){
 const ok=(name:string)=>isStartup({name,tags:[],eligibilityQuote:''});
 assert.equal(ok(`지역 제조창업허브 ${role} (제조 전문기업) ${term} 공고`),false);
 assert.equal(ok(`창업 ${role} 추천 참여 스타트업 ${term}`),true);
 }
 }
});
