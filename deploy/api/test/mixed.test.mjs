import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createApp} from '../src/app.mjs';
import {createStore} from '../src/store.mjs';
test('AC-129-1~3 역할별 정원, 동시 수락, 초대',async t=>{
  let now=Date.parse('2026-12-16T10:00:00Z');
  const listings=['x','y','z'].map(slug=>({slug,name:'영상 공모전 '+slug,deadline:'2026-12-23'}));
  const store=createStore();
  const srv=createServer(createApp({store,listings,now:()=>now}));
  await new Promise(r=>srv.listen(0,'127.0.0.1',r)); t.after(()=>srv.close());
  async function call(i,path,data,status=200){
    const resp=await fetch('http://127.0.0.1:'+srv.address().port+'/api/team/'+path,{method:data?'POST':'GET',headers:{'x-team-token':String(i).repeat(32),'content-type':'application/json'},body:data?JSON.stringify(data):undefined});
    const obj=await resp.json();if(status===null)return resp.status;assert.equal(resp.status,status,path+' '+JSON.stringify(obj).slice(0,150));return obj;
  }
  const data={slug:'x',role:'디자인',region:'온라인',slots:1,until:'2026-12-21',publish:true};
  for(const i of [1,2,3,4]) await call(i,'profile',{consent:true,nickname:'테스트'+i,fields:['기획'],bio:'비공개검사',awards:[],chatUrl:['https:','','open.kakao.com','o','localtest'+i].join('/')});
  await call(1,'recruit',{needFields:['개발'],ideaLine:'비공개 아이디어'});
  const board=async i=>(await call(i,'board')).posts;
  const needs=[{role:'개발',slots:2},{role:'디자인',slots:1},{role:'기획',slots:1}];
  for(const bad of [[],null,[null],[needs[0],needs[0]],[{role:'개발',slots:0}],[{role:'기타아님',slots:1}],[needs[0],{role:'디자인',slots:19}]]) await call(1,'board',{...data,needs:bad},400);
  const {id}=await call(1,'board',{...data,needs});
  const join=`board/${id}/join`, read=async()=> (await board(1))[0].needs.map(n=>n.remaining);
  assert.deepEqual(await read(),[2,1,1]);
  const a=await call(2,join,{role:'디자인'}), b=await call(3,join,{role:'디자인'});
  await call(2,join,{role:'기획'},409);
  const results=await Promise.all([a,b].map(r=>call(1,`requests/${r.id}/accept`,{},null)));
  assert.deepEqual([...results].sort(),[200,409]);assert.deepEqual(await read(),[2,0,1]);
  const other=results[0]===409?2:3;
  await call(other,join,{role:'디자인'},409);await call(other,join,{});
  assert.equal((await board(other))[0].applied,'개발');
  await call(1,'recruit',{needFields:['기획'],listingSlug:'x',listingName:'영상 공모전 x'});
  const invite=await call(1,'requests',{toId:Object.keys(store.db.profiles)[3],message:'함께해요'});
  await call(4,`requests/${invite.id}/accept`,{});assert.deepEqual(await read(),[2,0,0]);
});
