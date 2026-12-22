// 웹과 앱을 로컬 빌드한 뒤 node scripts/idea-resume-e2e.ts [앱 dist 경로]
import {draftCriteria} from '@gonggokok/core';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const web=resolve('dist'), app=resolve(process.argv[2]??'../gonggo-appsintoss/dist');
const catalog:{name:string;slug:string;aiUse:string}[]=JSON.parse(readFileSync(join(web,'app-data/explore.json'),'utf8'));
const inputs=JSON.parse(readFileSync('deploy/api/data/draft-input.json','utf8'));
const sample=catalog.find(r=>inputs[r.slug]?.source==='공식' && r.aiUse!=='FORBIDDEN' && inputs[r.slug]?.l.category==='해커톤');
assert(sample,'공식 기준이 있는 활성 해커톤 필요');
const slug=sample.slug, text='버스 정류장에서 진동으로 승차 위치를 알려주는 앱';
const localChrome = resolve(homedir(),'Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH ?? (existsSync(localChrome) ? localChrome : undefined)});
try {
  for(const dir of [web,app])for(const width of [320,390,1360]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
    page.setDefaultTimeout(10000);
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    let posts=0;
    const headings=draftCriteria(inputs[slug]).map(c=>c.name);
    const valid={ok:true,slug,headings,sections:headings.map(heading=>({heading,body:'테스트용 초안'}))};
    let release!:()=>void;
    const reply=new Promise<void>(resolve=>{release=resolve});
    await page.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type'};
      if(url.pathname==='/api/team/draft'){
        if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
        if(req.method()==='POST'){
          posts++;
          assert.deepEqual(req.postDataJSON(),{slug,idea:text,full:true});
          if(posts===1)return route.fulfill({headers,json:{...valid,slug:'wrong-contest'}});
          if(posts===2)return route.fulfill({headers,json:{...valid,sections:valid.sections.slice(1)}});
          await reply;
          return route.fulfill({headers,json:valid});
        }
      }
      if(req.method()!=='GET')return route.abort();
      const data=url.pathname.startsWith('/app-data/');
      if(!data && url.host!=='local.test')return route.abort();
      const root=data?web:dir, file=resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(!file.startsWith(root+sep)||!existsSync(file))return route.abort();
      return route.fulfill({path:file,headers});
    });
    // 고립된 새 브라우저에서 준비 틀을 이미 연 기기를 재현한다.
    const home='https://local.test/';
    const isWeb=dir===web;
    if(isWeb)await page.addInitScript(k=>localStorage.setItem('gk_usage',JSON.stringify({framesOpened:[k]})),slug);
    await page.goto(home+(isWeb?'start/draft/?g=':'draft.html?slug=')+slug);
    const idea=page.locator(isWeb?'#idea':'[data-idea]');
    const submit=page.locator(isWeb?'#gen':'[data-dr-cta]');
    await idea.fill(text);
    await page.reload();
    await idea.waitFor();
    assert.equal(await idea.inputValue(),text);
    await idea.fill('https://example.org');
    await page.goto(home);
    const row=page.locator('a').filter({hasText:'아이디어 이어 쓰기'});
    await row.waitFor();
    assert.equal(await row.count(),1);
    assert(!(await page.locator('body').innerText()).includes(text));
    assert.equal(posts,0);
    await row.click();
    await idea.waitFor();
    assert.equal(await idea.inputValue(),text);
    const readDraft=()=>page.evaluate(k=>localStorage.getItem(k),(isWeb?'gk_draft:':'gonggo-draft-v1:')+slug);
    const initial=await readDraft();
    for(let attempt=0;attempt<2;attempt++){
      await submit.click();
      await page.getByText(/공고와 초안이 일치하는지/).waitFor();
      assert.equal(await readDraft(),initial);
      assert.equal(await page.evaluate(()=>localStorage.getItem('gonggo-prep-trial-v1')),null);
      await page.reload();
      await idea.waitFor();
    }
    const requested=page.waitForRequest(r=>r.method()==='POST'&&new URL(r.url()).pathname==='/api/team/draft');
    await submit.click();
    await requested;
    const edit='좌석 대신 정류장을 알려주는 앱';
    if(isWeb)await idea.fill(edit);
    else await page.evaluate(({slug,edit})=>{
      const key='gonggo-draft-v1:'+slug;
      const before=JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(key,JSON.stringify({...before,idea:edit}));
    },{slug,edit});
    release();
    await page.getByText(/새 초안을 적용하지 않았어요/).waitFor();
    await page.reload();
    await idea.waitFor();
    assert.equal(await idea.inputValue(),edit);
    assert.equal(posts,3);
    await idea.fill(text);
    await submit.click();
    const sections=page.locator(isWeb?'#sections textarea':'[data-sec]');
    await sections.first().waitFor();
    assert.equal(await sections.count(),headings.length);
    assert.equal(posts,4);
    if(!isWeb)assert.equal(await page.evaluate(()=>localStorage.getItem('gonggo-prep-trial-v1')),JSON.stringify(slug));
    // 마지막 작업이 목록에서 사라져도 남은 글과 보관본은 기기에서 다시 찾는다.
    const prefix=isWeb?'gk_draft:':'gonggo-draft-v1:';
    await page.evaluate(prefix=>{
      const slug='expired-fixture';
      localStorage.setItem(prefix+slug,JSON.stringify({
        v:1,slug,listingName:'지난 공고',idea:'예전 문장',sections:[],updatedAt:'2020-01-05T12:00:00Z',
      }));
      localStorage.setItem('gonggo-last-draft-v1',slug);
    },prefix);
    await page.goto(home);
    const library=page.locator('[data-draft-library]');
    await library.waitFor();
    assert.match(await library.innerText(),/2건/);
    await library.click();
    const cards=page.locator('.draft-library details');
    assert.equal(await cards.count(),2);
    assert.equal(await cards.locator('textarea').count(),0);
    await cards.last().locator('summary').click();
    assert.equal(await cards.last().locator('textarea').inputValue(),'예전 문장');
    assert.equal(await cards.last().locator('a').count(),0);
    await cards.first().locator('summary').click();
    assert((await cards.first().locator('textarea').inputValue()).includes(text));
    await cards.first().locator('a').click();
    await sections.first().waitFor();
    assert.equal(await idea.inputValue(),text);
    assert.equal(posts,4);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('PASS',isWeb?'web':'app',width);
  }
} finally {await browser.close();}
