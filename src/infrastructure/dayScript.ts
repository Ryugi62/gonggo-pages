// SPEC §47 AC-219 → §55 4회차: 배지 3단 경계는 core DDAY_URGENT_MAX·DDAY_WARN_MAX(앱 AC-549 정본 — soon = D-day, warn = D-1~3).
import { DDAY_URGENT_MAX, DDAY_WARN_MAX, SHELF_CLOSED } from '@gonggokok/core';
// SPEC §34 AC-132·§35 AC-142·143 — 빌드 뒤 날이 지나도 화면이 맞게: 배지·지난 행 걷기·건수·빈 상태·마감 CTA·끝난 원문 길.
// 오늘 마감이라도 적힌 시각(data-deadline-time·data-row-time)이 지금(KST)보다 이르면 지난 것으로 본다.
// 목록 줄 날짜 칸(When.astro)은 쉼표마다 .nb로 다시 묶는다(사파리 26.4 줄바꿈, §79 12/24 r1).
// 쓰는 DOM은 좁게: querySelectorAll · getAttribute · setAttribute · removeAttribute · hasAttribute · classList · textContent · hidden.
export const DAY_SCRIPT = `(function(){
var t=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
var hm=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
var at=function(d){return Date.parse(d+'T12:00:00Z')};
var diff=function(d,tm){var n=Math.round((at(d)-at(t))/864e5);if(n===0&&tm&&tm<=hm)n=-1;return n};
document.querySelectorAll('[data-tracks]').forEach(function(el){try{
var ts=JSON.parse(el.getAttribute('data-tracks')),k=0;while(k<ts.length-1&&diff(ts[k][0],ts[k][1])<0)k++;
var set=function(e,a,v){if(v)e.setAttribute(a,v);else e.removeAttribute(a)},b=el.querySelector('[data-deadline]'),w=el.querySelector('[data-when]'),c=el.querySelector('[data-when-time]');
if(c)c.textContent=ts[k][1];var md=el.querySelector('[data-md]');if(md)md.textContent=+ts[k][0].slice(5,7)+'월 '+ +ts[k][0].slice(8)+'일';
if(el.hasAttribute('data-row-deadline')){set(el,'data-row-deadline',ts[k][0]);set(el,'data-row-time',ts[k][1])}
if(b){set(b,'data-deadline',ts[k][0]);set(b,'data-deadline-time',ts[k][1])}
if(w){var d=el.querySelector('[data-when-date]'),n=el.querySelector('[data-when-name]'),i=ts[k][2].search(/\\d+월[ \\u00a0]\\d+일/);
if(d&&n&&i>=0){n.textContent=ts[k][2].slice(0,i);var s=ts[k][2].slice(i);if(d.firstElementChild){d.textContent='';s.split(', ').forEach(function(x,j,a){var e=document.createElement('span');e.className='nb';e.textContent=x+(j<a.length-1?',':'');d.append(j?' ':'',e)})}else d.textContent=s}else if(w.textContent!==ts[k][2])w.textContent=ts[k][2]}
el.querySelectorAll('[data-trk]').forEach(function(x){x.hidden=+x.getAttribute('data-trk')<=k})}catch(e){}});
var closedNow=false;
document.querySelectorAll('[data-deadline]').forEach(function(el){
var n=diff(el.getAttribute('data-deadline'),el.getAttribute('data-deadline-time'));var lg=el.classList.contains('lg');
var tm=el.getAttribute('data-deadline-time');
if(el.hasAttribute('data-left'))el.textContent=n<0?'마감됐어요':n===0?'오늘'+(tm?' '+tm:''):n===1?'내일':n>90?'':n+'일 남음';else el.textContent=n<0?(lg?'마감됐어요':'마감'):n===0?'D-day':'D-'+n;
el.classList.toggle('closed',n<0);el.classList.toggle('soon',n>=0&&n<=${DDAY_URGENT_MAX});el.classList.toggle('warn',n>${DDAY_URGENT_MAX}&&n<=${DDAY_WARN_MAX});
if(lg&&n<0)closedNow=true});
if(closedNow)document.querySelectorAll('[data-panel]').forEach(function(el){el.setAttribute('style','--c:${SHELF_CLOSED}')});
if(closedNow){
document.querySelectorAll('[data-closed-href]').forEach(function(a){
a.setAttribute('href',a.getAttribute('data-closed-href'));a.textContent=a.getAttribute('data-closed-label')||a.textContent;
a.removeAttribute('target');a.removeAttribute('rel');a.removeAttribute('ping');a.removeAttribute('data-intent')});
document.querySelectorAll('[data-closed-show]').forEach(function(el){el.hidden=false})}
var seen={},shown={};
document.querySelectorAll('[data-row-deadline]').forEach(function(r){
var g=r.getAttribute('data-group')||'';seen[g]=true;
if(diff(r.getAttribute('data-row-deadline'),r.getAttribute('data-row-time'))<0){r.hidden=true;return}
if(r.hasAttribute('data-off'))return;
var cap=+(r.getAttribute('data-cap')||0);shown[g]=(shown[g]||0)+1;
if(cap&&shown[g]>cap){r.hidden=true;shown[g]=cap}});
var first={};document.querySelectorAll('[data-row-deadline]').forEach(function(r){var g=r.getAttribute('data-group')||'';r.removeAttribute('data-top');if(!r.hidden&&!r.hasAttribute('data-off')&&!first[g]){first[g]=true;r.setAttribute('data-top','')}});
document.querySelectorAll('[data-count]').forEach(function(el){var g=el.getAttribute('data-count');if(seen[g])el.textContent=String(shown[g]||0)});
document.querySelectorAll('[data-empty]').forEach(function(el){var g=el.getAttribute('data-empty');if(seen[g])el.hidden=(shown[g]||0)>0});
document.querySelectorAll('[data-hist]').forEach(function(el){try{var h=JSON.parse(el.getAttribute('data-hist'));var n=+el.getAttribute('data-total');for(var d in h){var pp=d.split(' ');if(diff(pp[0],pp[1])<0)n-=h[d]}el.textContent=String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g,',')}catch(e){}});
})();`;

// 분류·대상·주별·상시 목록에서만 열어 둔 사이의 마감을 반영한다.
export const LIVE_INDEX_DAY = `(function(){
function tick(){
  ${DAY_SCRIPT}
  window.dispatchEvent(new Event('index-day'));
}
function schedule(){setTimeout(function(){if(!document.hidden)tick();schedule()},60000-Date.now()%60000+20)}
tick();schedule();
document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
})();`;
