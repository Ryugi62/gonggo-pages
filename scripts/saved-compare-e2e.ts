// 웹과 앱을 로컬 빌드한 뒤 node scripts/saved-compare-e2e.ts [앱 dist 경로]
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const web=resolve('dist'), app=resolve(process.argv[2]??'../gonggo-appsintoss/dist');
const catalog:{name:string;slug:string;aiUse:string}[]=JSON.parse(readFileSync(join(web,'app-data/explore.json'),'utf8'));
const sample=['UNSTATED','FORBIDDEN','ALLOWED'].map(rule=>{
  const row=catalog.find(r=>r.aiUse===rule && r.name.length<60);
  assert(row,'비교에 필요한 공고가 없습니다 '+rule);
  return row;
});
const localChrome = resolve(homedir(),'Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH ?? (existsSync(localChrome) ? localChrome : undefined)});
try {
  for(const dir of [web,app])for(const width of [320,390,1360]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
    page.setDefaultTimeout(10000);
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    let unavailable=false;
    await page.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      if(req.method()!=='GET')return route.abort();
      const data=url.pathname.startsWith('/app-data/');
      if(!data && url.host!=='local.test')return route.abort();
      const root=data?web:dir, file=resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(!file.startsWith(root+sep)||!existsSync(file))return route.abort();
      const headers={'access-control-allow-origin':'*'};
      if(unavailable && url.pathname.endsWith('/'+sample[2].slug+'.json'))return route.fulfill({status:503,headers,body:''});
      return route.fulfill({path:file,headers});
    });
    await page.goto('https://local.test/');
    const q=page.locator(dir===web?'#q':'[data-find-search]');
    const button=page.locator('.compare-open'), modal=page.locator('.saved-compare');
    await page.locator('[data-mark]').first().waitFor();
    for(const item of sample){
      await q.fill(item.name);
      const selector='[data-mark="'+item.slug+'"]';
      await page.locator(selector).click();
      await page.locator(selector+'[aria-pressed=true]').waitFor();
    }
    assert.match(await button.innerText(),/3개/);
    await button.click();
    const allowed=modal.getByText('사용 가능',{exact:true});
    await allowed.waitFor();
    await modal.getByText('사용 금지',{exact:true}).waitFor();
    assert(await modal.evaluate(e=>e.scrollWidth<=e.clientWidth));
    const selects=modal.locator('select');
    const pair=()=>selects.evaluateAll(xs=>xs.map(x=>(x as HTMLSelectElement).value));
    assert.deepEqual(await pair(),[sample[2].slug,sample[1].slug]);
    await selects.first().selectOption(sample[0].slug);
    await modal.locator('a').first().click();
    await page.waitForURL(u=>u.href.includes(sample[0].slug),{waitUntil:'domcontentloaded'});
    await page.goBack({waitUntil:'domcontentloaded'});
    await modal.waitFor();
    assert.deepEqual(await pair(),[sample[0].slug,sample[1].slug]);
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'hidden'});
    await page.reload();
    await button.waitFor();
    assert(!await modal.isVisible());
    unavailable=true;
    await button.click();
    const retry=modal.getByText('상세 다시 불러오기');
    await retry.waitFor();
    assert(!await allowed.count());
    unavailable=false;
    await retry.click();
    await allowed.waitFor();
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('PASS',dir===web?'web':'app',width);
  }
} finally { await browser.close(); }
