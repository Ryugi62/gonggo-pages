// 모든 화면이 싣는 작은 스크립트(/door.js) — 깨진 외부 그림 표식(data-broken, Layout의 전역 CSS가 숨김)과 「맨 위로」. 페이지마다 인라인으로 싣지 않아 상세 ≤40KB를 지킨다.
import { moveStored } from './movedStore.ts';

/** 「맨 위로」 — 위로 올리는 스크롤에 나타난다. 열린 직후 1초의 복원 스크롤만 뺀다 */
export const TO_TOP_SCRIPT = "(function(){if(typeof document==='undefined'||!document.querySelector)return;var b=document.querySelector('.to-top');if(!b)return;var set=function(v){if(v){var bar=document.querySelector('.cta-bar:not([hidden])');if(bar&&bar.offsetHeight&&(!window.getComputedStyle||getComputedStyle(bar).position==='fixed')){b.style.bottom=(bar.offsetHeight+16)+'px';}else{b.style.bottom='';}}b.hidden=!v;};var y0=window.scrollY,vh=window.innerHeight,u=0,t0=Date.now();['touchstart','touchmove','wheel','keydown','pointerdown'].forEach(function(n){window.addEventListener(n,function(){u=Date.now()},{passive:true})});window.addEventListener('scroll',function(){var y=window.scrollY;if(y<=vh||y>y0)set(false);else if(y<y0&&Date.now()-t0>1000)set(true);y0=y},{passive:true});b.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'});set(false)})})();";

/** 합쳐서 없어진 공고를 이 기기에 저장해 둔 사람만 한 번 옮긴다(SPEC §69). 표가 바뀔 때만 다시 받는다 */
const movedScript = (version: string) => `(function(){try{var s=localStorage,K='gk_moved',V='${version}';if(s.getItem(K)===V)return;if(!Object.keys(s).some(function(k){return /^(gk_|gonggo-progress)/.test(k)}))return;fetch('/app-data/moved.json').then(function(r){return r.ok?r.json():Promise.reject()}).then(function(m){var hit=(${moveStored.toString()})(s,m);s.setItem(K,V);if(!hit.length)return;if(hit.some(function(h){return location.pathname.indexOf('/g/'+h+'/')===0||new URLSearchParams(location.search).get('g')===h}))location.reload();else dispatchEvent(new StorageEvent('storage'))}).catch(function(){})}catch(e){}})();`;

export function doorScript(movedVersion?: string): string {
  return `(function(){if(typeof document==='undefined'||!document.images)return;var mark=function(i){i.setAttribute('data-broken','1')};document.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='IMG')mark(t)},true);var sweep=function(){for(var i=0,m=document.images;i<m.length;i++)if(m[i].complete&&m[i].naturalWidth===0&&m[i].getAttribute('src'))mark(m[i])};sweep();addEventListener('load',sweep)})();
${TO_TOP_SCRIPT}${movedVersion ? `\n${movedScript(movedVersion)}` : ''}`;
}
