// 양쪽 로컬 빌드 후 node scripts/team-return-e2e.ts [앱 dist 경로]
// 브라우저 요청을 전부 가로챈다. 실서버, 계정, 외부 발송 없이 수락 전후와 통신 실패를 재현한다.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const web = resolve('dist');
const app = resolve(process.argv[2] ?? '../gonggo-appsintoss/dist');
const catalog = JSON.parse(readFileSync(join(web,'app-data/explore.json'),'utf8'));
const event = catalog.find((x:{slug:string})=>Boolean(x.slug));
assert(event);
const localChrome = resolve(homedir(),'Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH ?? (existsSync(localChrome) ? localChrome : undefined)});
try {
  for (const dir of [web,app]) for (const width of [390,1360]) {
    const page = await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
    page.setDefaultTimeout(7000);
    let many=false;
    let accepted=false, fail=false, writes=0, summaries=0;
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
      if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
      if(req.method()!=='GET'){if(url.pathname.startsWith('/api/team/'))writes++;return route.abort();}
      if(url.pathname==='/api/team/board/counts'){
        summaries++;
        return route.fulfill({headers,json:{counts:{[event.slug]:2,other:0}}});
      }
      if(url.pathname==='/api/team/board'){
        if(fail)return route.fulfill({status:503,json:{},headers});
        return route.fulfill({headers,json:{registered:true,meetings:['평일 저녁','주말'],experiences:['처음도 환영','경험 필수'],roles:['디자인','개발'],regions:['온라인'],
          posts:Array.from({length:many?23:1},(_,index)=>({id:'local'+index,meeting:'주말',experience:'처음도 환영',slug:event.slug,role:'디자인',region:'온라인',slots:1,remaining:accepted?0:1,
            until:event.deadline,mine:false,state:accepted?'accepted':'pending'}))}});
      }
      if(url.pathname==='/app-data/explore.json')return route.fulfill({headers,json:catalog});
      if(url.host!=='local.test')return route.abort();
      const file=resolve(dir,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(!file.startsWith(dir+sep)||!existsSync(file))return route.abort();
      return route.fulfill({path:file});
    });
    const scope=encodeURIComponent(event.slug);
    await page.goto('https://local.test/');
    const search=page.locator(dir===web?'#q':'[data-find-search]');
    await search.fill(event.name);
    const link=page.locator('a[data-open-teams="'+scope+'"]');
    await link.waitFor();
    assert.match(await link.innerText(),/2팀/);
    assert.equal(summaries,1);
    assert.equal(await page.evaluate(()=>localStorage.getItem('gk_team_token')),null);
    assert.ok((await link.boundingBox())!.height>=44);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    await link.click();
    await page.waitForURL('**/*board=1*');
    assert.equal(new URL(page.url()).searchParams.get(dir===web?'g':'slug'),event.slug);
    const role=page.locator('[data-role]'), tab=page.locator('[data-mode=applied]'), sync=page.locator('[data-sync]');
    await tab.click();
    await role.selectOption('개발');
    await page.locator('[data-clear]').click();
    assert.equal(await role.inputValue(),'');
    await role.selectOption('디자인');
    await page.locator('[data-region]').selectOption('온라인');
    await page.getByText('지원함 · 요청함',{exact:true}).waitFor();
    const meeting=page.locator('[data-meeting]'),experience=page.locator('[data-experience]');
    await meeting.selectOption('평일 저녁');
    assert.equal(await page.locator('[data-post]').count(),0);
    await meeting.selectOption('주말');
    await experience.selectOption('경험 필수');
    assert.equal(await page.locator('[data-post]').count(),0);
    await experience.selectOption('처음도 환영');
    await page.getByText('주말 · 처음도 환영',{exact:true}).waitFor();
    accepted=true;fail=true;
    await sync.click();
    await page.locator('[data-notice]').filter({hasText:'이전 결과'}).waitFor();
    assert(await page.getByText('지원함 · 요청함',{exact:true}).isVisible());
    fail=false;
    await sync.click();
    await page.getByText('수락됨 · 연락하기',{exact:true}).waitFor();
    await page.reload();
    await page.getByText('수락됨 · 연락하기',{exact:true}).waitFor();
    assert.equal(await tab.getAttribute('aria-pressed'),'true');
    assert.equal(await role.inputValue(),'디자인');
    assert.equal(await page.locator('[data-region]').inputValue(),'온라인');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    assert.equal(await meeting.inputValue(),'주말');
    assert.equal(await experience.inputValue(),'처음도 환영');
    await page.locator('[data-clear]').click();
    assert.equal(await meeting.inputValue(),'');
    assert.equal(await experience.inputValue(),'');
    assert.equal(await page.locator('[data-post]').count(),1);
    many=true;
    await page.locator('[data-all]').click();
    await page.locator('[data-search]').waitFor();
    await page.locator('[data-mode=applied]').click();
    await page.locator('[data-role]').selectOption('디자인');
    const more=page.locator('[data-more]');
    await more.waitFor();
    assert.equal(await page.locator('[data-post]').count(),20);
    const delta=await page.locator('[data-browse]').evaluate(el=>{
      const top=(x:string)=>el.querySelector(x)!.getBoundingClientRect().top;
      return Math.round(top('[data-sync]')-top('[data-create]'));
    });
    assert(delta>0 && delta<450,'모집 글이 많아도 필터와 새로고침을 첫 화면 안에 유지 '+delta);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    console.log('panel',dir===web?'web':'app',width,delta);
    if(process.env.TEAM_SHOTS)await page.screenshot({path:join(process.env.TEAM_SHOTS,'panel-'+(dir===web?'web':'app')+'-'+width+'.png')});
    await more.click();
    assert.equal(await page.locator('[data-post]').count(),23);
    assert(await more.isHidden());
    assert.equal(writes,0);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('PASS',dir===web?'web':'app',width);
  }
} finally { await browser.close(); }
