// SPEC §35 AC-144·§36 AC-153·156 — 목록 칩은 분류를 유지한 채 그 자리에서 좁힌다(주소 ?t=<slug>, 건수 다시 셈, 뒤로 복원). JS가 없으면 칩은 기존 /t/ 링크.
// 지난 행(hidden)은 칩을 풀어도 세지 않는다. 필터로 감춘 행은 data-off(CSS display:none). 걸러서 0건이면 「필터 풀고 N건 보기」.
// SPEC §46 AC-207 — 필터 화면이 넘긴 조건(sessionStorage gk-apply:<경로>)을 되감긴 목록에서 받아 주소를 바꿔 적용.
// SPEC §47 AC-211 — 머리 설명 칸 하나: 설명은 유지하고 단추 밖 조건만 별도로 표시한다.
// SPEC §44 AC-196 — 적용한 조건을 목록 머리에 글자로([data-filter-summary]) + 초기화.
// SPEC §43 AC-189 — 대상 여러 개(OR, ?t=a,b)·마감 기간(?d=7|30)·필터 링크([data-filter-link] href에 같은 조건)·적용 수 배지([data-filter-badge]).
// 규칙은 src/domain/listFilter.ts(parseFilter·matches·filterQuery·activeCount)와 같다 — 시험 tests/listFilter·day3가 둘을 같은 사례로 잰다.
export const CHIP_SCRIPT = `(function(){
var chips=Array.prototype.slice.call(document.querySelectorAll('[data-chip]'));
if(!chips.length)return;
var rows=document.querySelectorAll('[data-row-deadline]');
var names={};
chips.forEach(function(c){names[c.getAttribute('data-slug')]=c.getAttribute('data-tag')});
Array.prototype.forEach.call(document.querySelectorAll('[data-tag-map]'),function(m){try{var o=JSON.parse(m.getAttribute('data-tag-map')||'{}');for(var k in o)names[k]=o[k]}catch(x){}});
var cur={tags:[],due:null};
var DAY=86400000;
function today(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10)}
function query(f){var p=[];if(f.tags.length)p.push('t='+f.tags.join(','));if(f.due)p.push('d='+f.due);return p.length?'?'+p.join('&'):''}
function parse(s){var t=/[?&]t=([a-z0-9,-]+)/.exec(s),d=/[?&]d=(7|30)(?:&|$)/.exec(s);var tags=t?t[1].split(',').filter(function(x,i,a){return x&&a.indexOf(x)===i}):[];return{tags:tags,due:d?Number(d[1]):null}}
function apply(f,clock){
cur=f;var want=f.tags.map(function(s){return names[s]}).filter(Boolean);var t0=Date.parse(today()+'T00:00:00Z');
chips.forEach(function(c){var on=f.tags.indexOf(c.getAttribute('data-slug'))>=0;c.classList.toggle('on',on);c.setAttribute('aria-pressed',on?'true':'false')});
var n=0,all=0,first=false,active=f.tags.length+(f.due?1:0);
rows.forEach(function(r){var tags=(r.getAttribute('data-tags')||'').split(',');
var off=want.length>0&&!want.some(function(w){return tags.indexOf(w)>=0});
if(!off&&f.due){var dl=r.getAttribute('data-row-deadline');var days=Math.round((Date.parse(dl+'T00:00:00Z')-t0)/DAY);off=!(days>=0&&days<=f.due)}
if(off)r.setAttribute('data-off','');else r.removeAttribute('data-off');
if(r.getAttribute('data-group')==='lead')return;
if(!r.hidden)all++;
r.removeAttribute('data-top');
if(!off&&!r.hidden){n++;if(!first){first=true;r.setAttribute('data-top','')}}});
document.querySelectorAll('[data-count="list"]').forEach(function(el){el.textContent=String(n)});
document.querySelectorAll('[data-empty="list"]').forEach(function(el){el.hidden=n>0||active>0});
document.querySelectorAll('[data-empty-filter]').forEach(function(el){el.hidden=!(active&&n===0)});
document.querySelectorAll('[data-total-open]').forEach(function(el){el.textContent=String(all)});
document.querySelectorAll('[data-filter-link]').forEach(function(a){a.setAttribute('href',a.getAttribute('data-filter-link')+(query(f)||'?f=0'))});
document.querySelectorAll('[data-filter-badge]').forEach(function(b){b.textContent=String(active);b.hidden=!active});
var parts=f.tags.filter(function(t){return !chips.some(function(c){return c.getAttribute('data-slug')===t})}).map(function(t){return names[t]}).filter(Boolean);if(f.due)parts.push(f.due+'일 안에 마감');
document.querySelectorAll('[data-filter-summary]').forEach(function(el){el.textContent='적용한 조건 · '+parts.join(' · ')});
document.querySelectorAll('[data-filter-applied]').forEach(function(el){el.hidden=!parts.length});
document.querySelectorAll('[data-index]').forEach(function(el){el.dispatchEvent(new Event(clock?'index-recount':'index-filter'))})}
function go(f){history.pushState({t:query(f)},'',location.pathname+query(f));apply(f)}
chips.forEach(function(c){c.addEventListener('click',function(e){
e.preventDefault();var s=c.getAttribute('data-slug');var i=cur.tags.indexOf(s);var tags=i>=0?cur.tags.filter(function(x){return x!==s}):cur.tags.concat([s]);go({tags:tags,due:cur.due})})});
document.querySelectorAll('[data-clear]').forEach(function(b){b.addEventListener('click',function(e){if(e&&e.preventDefault)e.preventDefault();go({tags:[],due:null})})});
function pending(){var k='gk-apply:'+location.pathname.replace(/index\\.html$/,''),q=null;try{q=sessionStorage.getItem(k);if(q!==null)sessionStorage.removeItem(k)}catch(x){}
if(q===null)return false;var f=parse(q==='?f=0'?'':q);history.replaceState({t:query(f)},'',location.pathname+query(f));apply(f);return true}
window.addEventListener('index-day',function(){apply(cur,true)});
window.addEventListener('popstate',function(){apply(parse(location.search))});
window.addEventListener('pageshow',function(){pending()});
if(!pending())apply(parse(location.search));
})();`;
