// 두 로컬 빌드와 export-draft-input.ts 실행 후 node scripts/check-draft-coverage.ts [앱 dist 경로]
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {draftCriteria,draftGate,ideaDraftPrompt,buildPrepFrame,draftOutline} from '@gonggokok/core';
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
const app=resolve(process.argv[2]??'../gonggo-appsintoss/dist');
const home=read('dist/app-data/explore.json');
const teams=new Map<string,{deadline:string|null}>(read('deploy/api/data/team-catalog.json').map((r:{slug:string})=>[r.slug,r]));
const drafts=read('deploy/api/data/draft-input.json');
type Score={name:string;weight:number|null};
type Proof={agree:boolean;items:Score[]};
type Kit={criteriaVerified?:Proof;source?:string;brief?:{label:string;text:string;more?:string[]}};
const bundled=new Map<string,Kit|undefined>(read(resolve(app,'pro/prep-candidates.json')).items.map((x:{slug:string;kit?:Kit})=>[x.slug,x.kit]));
const pairs=(xs:Score[])=>xs.map(x=>[x.name,x.weight??null]);
const kit=read('data/kit.json');
import {buildDay} from '../src/infrastructure/config.ts';
const today=buildDay();
const prep=read('data/prep.json');
let official=0,local=0,submission=0,editable=0,briefs=0,quoted=0;
const idea='제주의 설화를 소리로 들려주는 여행 지도';
for (const [slug,entry] of Object.entries(drafts) as [string,typeof drafts[string]][]) {
  const prompt=ideaDraftPrompt(entry.l,entry,idea);
  // 원문이 AI를 금지한 공고(aiBanQuote)는 서버 입력에 aiUse만 싣는다 — 개요 대조 대신 초안이 거절되는지 본다
  if(entry.l.aiUse==='FORBIDDEN'){assert.equal(prompt,'',slug);assert(draftGate(entry.l,entry),slug);assert.equal(entry.l.kit,undefined,slug);continue;}
  const brief=kit[slug]?.brief;
  assert.deepEqual(entry.l.kit?.brief,brief,slug);
  if(brief){
    const detail=read('dist/app-data/g/'+slug+'.json');
    assert.equal(detail.raw.url,kit[slug].source,slug);
    assert.equal(detail.raw.kit?.source,detail.raw.url,slug);
    assert.deepEqual(detail.raw.kit?.brief,brief,slug);
    if(bundled.has(slug)){
      assert.deepEqual(bundled.get(slug)?.brief,brief,slug);
      assert.equal(bundled.get(slug)?.source,detail.raw.url,slug);
    }
    briefs++;
    if(prompt){
      for(const part of [brief.text,...(brief.more??[])])assert(prompt.includes(JSON.stringify(part)),slug);
      quoted++;
    }
  }
  if(draftGate(entry.l,entry)){assert.equal(prompt,'',slug);continue;}
  editable++;
  assert.equal(prompt.includes('평가항목(원문 순서)'),entry.source==='공식',slug);
  assert.equal(prompt.includes('분류별 추천 목차'),entry.source!=='공식',slug);
  const file=prep[slug]?.deliverable;
  if(file){
    assert.equal(entry.l.deliverable,file,slug);
    assert(prompt.includes('제출물(공고 요약): '+file),slug);
    submission++;
  }
}
assert(home.length>0);
for(const {slug,aiUse,deadline} of home){
  assert.match(slug,/^[a-zA-Z0-9_-]+$/);
  const detail=read('dist/app-data/g/'+slug+'.json');
  assert.equal(detail.slug,slug);
  assert.equal(detail.raw.slug,slug);
  assert(teams.has(slug)&&drafts[slug],slug);
  assert.equal(teams.get(slug)!.deadline,deadline,slug);
  for(const v of [detail.aiUse,detail.raw.aiUse,drafts[slug].l.aiUse])assert.equal(v,aiUse,slug);
  if(drafts[slug].source){
    const d=drafts[slug];
    assert.equal(detail.raw.deliverable,d.l.deliverable,slug);
    const frame=buildPrepFrame(detail.raw,today);
    assert.equal(draftGate(detail.raw,frame),draftGate(d.l,d),slug);
    assert.deepEqual(draftOutline(frame),draftOutline(d),slug);
  }
  if(drafts[slug].source!=='공식')continue;
  const proof=kit[slug]?.criteriaVerified;
  assert(proof?.agree,slug);
  const expected=pairs(proof.items);
  assert.deepEqual(pairs(draftCriteria(drafts[slug])),expected,slug);
  assert.deepEqual(detail.raw.kit?.criteriaVerified,proof,slug);
  if(bundled.has(slug)){
    assert.deepEqual(bundled.get(slug)?.criteriaVerified,proof,slug);
    local++;
  }
  official++;
}
console.log({home:home.length,editable,submission,briefs,quoted,official,bundled:local,remote:official-local});
