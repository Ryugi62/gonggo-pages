// 사용: npm run build 뒤 node scripts/draft-wait-e2e.mjs [그림 폴더] — 편집 화면: 오래 걸림·실패·같은 인터넷 한도·초안 없음을 폰/PC × 흰/검은에서 동시에 눌러 본다
import { createRequire } from 'node:module';
import { createServer } from 'node:http'; import { mkdirSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs'; import { extname, join } from 'node:path'; import assert from 'node:assert/strict';
const R=process.cwd(); const { chromium } = createRequire(R+'/package.json')('playwright-core'); const OUT=process.argv[2]; if(OUT) mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const s=createServer((q,r)=>{let f=join(R,'dist',decodeURIComponent(new URL(q.url,'http://x').pathname)); if(existsSync(f)&&statSync(f).isDirectory())f=join(f,'index.html'); if(!existsSync(f)){r.statusCode=404;return r.end()} r.setHeader('content-type',T[extname(f)]??'application/octet-stream'); r.end(readFileSync(f))});
await new Promise(r=>s.listen(0,'127.0.0.1',r)); const base=`http://127.0.0.1:${s.address().port}`;
const P=join(process.env.HOME,'Library/Caches/ms-playwright'); const e=readdirSync(P).filter(d=>d.startsWith('chromium_headless_shell-')).sort().at(-1); const d=readdirSync(join(P,e)).find(x=>x.startsWith('chrome-headless-shell'));
const b=await chromium.launch({executablePath:join(P,e,d,'chrome-headless-shell')}); const G='g-84fd5de3';
const ok={ok:true,slug:G,preview:{heading:'창의성',text:'쓸 것',truncated:false},headings:['창의성','실현가능성'],sections:['창의성','실현가능성'].map(h=>({heading:h,body:`예시 문장: [내 경험]에서 겪은 일을 ${h}에 맞춰 풀어요`}))};
const seen=async(p,w)=>{ await p.waitForTimeout(700); const r=await p.evaluate(()=>{const m=document.getElementById('gen-msg').getBoundingClientRect(); const x=m.left+20,y=(m.top+m.bottom)/2; const e=document.elementFromPoint(x,y); return {top:m.top,bottom:m.bottom,h:innerHeight,on:!!e&&(e.id==='gen-msg'||e.contains(document.getElementById('gen-msg')))}}); assert.ok(r.top>=56&&r.bottom<=r.h&&r.on,`${w} 까닭이 안 보임 ${JSON.stringify(r)}`); };
const run=async(name,opt,scheme)=>{
 const visit=async(plan,tag)=>{ const c=await b.newContext({...opt,colorScheme:scheme}); const p=await c.newPage(); const posts=[],errs=[]; p.on('pageerror',x=>errs.push(x.message));
  await p.route('**/api/team/**',r=>{ if(r.request().method()!=='POST')return r.fulfill({json:{fallback:'frame',reason:'not_made'}}); posts.push(r.request().postDataJSON()); return r.fulfill({json:plan[Math.min(posts.length,plan.length)-1]}) });
  await p.goto(`${base}/start/draft/?g=${G}`,{waitUntil:'networkidle'}); await p.waitForSelector('#edit:not([hidden])');
  assert.ok(await p.locator('#no-ghost').isHidden(),'초안 전 뼈대 글');
  const hs=(await p.locator('[data-outline] ol li').allTextContents()).map(x=>x.split(' · ')[0].trim()); assert.ok(hs.length,'항목 없음'); ok.headings=hs; ok.sections=hs.map(h=>({heading:h,body:`예시 문장: [내 경험]에서 겪은 일을 ${h}에 맞춰 풀어요`}));
  await p.fill('#idea','동네 어르신 이야기를 모은 문구'); await p.click('#gen');
  return {c,p,posts,errs,shot:()=>OUT&&p.screenshot({path:`${OUT}/${name}-${scheme}-${tag}.png`})}; };
 await Promise.all([
  (async()=>{ const v=await visit([{fallback:'frame',reason:'warming'},{fallback:'frame',reason:'warming'},ok],'기다림'); await v.p.waitForTimeout(500); assert.ok(await v.p.locator('#gen').isDisabled());
   await v.p.waitForSelector('#sections textarea, #sections section',{timeout:20000}); await v.p.waitForTimeout(700);
   assert.deepEqual(v.posts.map(x=>x.make),[true,false,false]); assert.ok(await v.p.locator('#no-ghost').isVisible(),'초안 뒤 뼈대 글'); await v.shot();
   await v.p.goto(`${base}/start/frame/?g=${G}`,{waitUntil:'networkidle'}); assert.match((await v.p.locator('a.to-editor').allTextContents()).join(),/이어 쓰기/); assert.deepEqual(v.errs,[]); await v.c.close(); })(),
  (async()=>{ const v=await visit([{fallback:'frame',reason:'addr_cap'}],'주소한도'); await v.p.waitForFunction(()=>document.getElementById('gen-msg').textContent.includes('같은 인터넷')); assert.ok(await v.p.locator('#gen').isHidden()); assert.ok(await v.p.locator('#no-ghost').isHidden()); assert.ok(await v.p.locator('#to-frame').isVisible()); await seen(v.p,'한도'); await v.shot();
   await v.p.goto(`${base}/start/frame/?g=${G}`,{waitUntil:'networkidle'}); assert.doesNotMatch((await v.p.locator('a.to-editor').allTextContents()).join(),/이어 쓰기/); assert.deepEqual(v.errs,[]); await v.c.close(); })(),
  (async()=>{ const v=await visit([{fallback:'frame',reason:'rejected'},ok],'실패'); await v.p.waitForFunction(()=>!document.getElementById('gen').disabled); assert.ok(await v.p.locator('#no-ghost').isHidden()); await seen(v.p,'실패'); await v.shot(); const m=await v.p.locator('#gen-msg').innerText();
   await v.p.click('#gen'); await v.p.waitForSelector('#sections textarea, #sections section',{timeout:8000}); assert.deepEqual(v.posts.map(x=>x.make),[true,true]); assert.deepEqual(v.errs,[]); await v.c.close(); console.log(name,scheme,'실패 글:',m); })(),
 ]); console.log('통과',name,scheme); };
const ph={viewport:{width:390,height:664},isMobile:true,hasTouch:true}, pc={viewport:{width:1280,height:800}};
const res=await Promise.allSettled([run('폰',ph,'light'),run('폰',ph,'dark'),run('PC',pc,'light'),run('PC',pc,'dark')]);
await b.close(); s.close(); for(const r of res) if(r.status==='rejected'){console.log('실패',r.reason?.message);process.exitCode=1}
