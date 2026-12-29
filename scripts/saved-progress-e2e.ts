// 웹과 앱을 로컬 빌드한 뒤 node scripts/saved-progress-e2e.ts [앱 dist 경로]
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const web=resolve('dist'), app=resolve(process.argv[2]??'../gonggo-appsintoss/dist');
const catalog:{name:string;slug:string;aiUse:string}[]=JSON.parse(readFileSync(join(web,'app-data/explore.json'),'utf8'));
assert(catalog.length>=3);
const ids=[catalog[0].slug,catalog[1].slug,catalog[2].slug];
const localChrome = resolve(homedir(),'Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH ?? (existsSync(localChrome) ? localChrome : undefined)});
try {
  for(const dir of [web,app])for(const width of [320,390,1360]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
    page.setDefaultTimeout(10000);
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    let posts=0;
    await page.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      const headers={'access-control-allow-origin':'*'};
      if(req.method()==='POST')posts++;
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
    const key=isWeb?'gk_saved':'ait-saved-deadlines';
    await page.addInitScript(({key,ids})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(ids));},{key,ids});
    await page.goto(home+(isWeb?'me/':'me.html'));
    const selects=page.locator('[data-progress]');
    const filter=(id:string)=>page.locator('[data-progress-filter="'+id+'"]');
    const row=(id:string)=>page.locator('[data-progress="'+id+'"]');
    await selects.first().waitFor();
    assert.equal(await selects.count(),3);
    for(const el of await page.locator('[data-progress],[data-progress-filter]').all()){
      const box=await el.boundingBox();
      assert(box && box.height>=44 && box.width>=44);
    }
    const first=(await selects.first().getAttribute('data-progress'))!;
    const last=(await selects.last().getAttribute('data-progress'))!;
    await row(last).selectOption('ready');
    await row(first).selectOption('sent');
    await filter('ready').click();
    await page.reload();
    await row(last).waitFor();
    assert.equal(await page.locator('[data-progress]:visible').count(),1);
    assert.equal(await row(last).inputValue(),'ready');
    await row(last).selectOption('saved');
    assert.equal(await page.locator('[data-progress]:visible').count(),0);
    await filter('all').click();
    await row(last).selectOption('ready');
    await page.evaluate(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k.startsWith('gonggo-progress-v1:'))throw new Error('quota');
        write.call(this,k,v);
      };
    });
    await row(first).selectOption('saved');
    assert.equal(await row(first).inputValue(),'sent');
    assert.match(await page.locator(isWeb?'#toast':'.progress-tools').innerText(),/저장하지 못했어요/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(posts,0);
    await page.goto(home);
    const shelf=page.locator(isWeb?'#cont-list a':'[data-home-continue] li a');
    await shelf.first().waitFor();
    assert.match(await shelf.first().innerText(),/준비 중/);
    assert.match(await shelf.last().innerText(),/제출 완료/);
    assert.deepEqual(errors,[]);
    console.log('PASS',isWeb?'web':'app',width);
    await page.close();
  }
} finally {await browser.close();}
