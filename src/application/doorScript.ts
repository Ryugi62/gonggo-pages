// SPEC §61 — 앱 문 클릭 스크립트(/door.js). §64: 깨진 외부 그림 표식(data-broken — Layout의 전역 CSS가 숨김)도 여기 — 페이지마다 인라인으로 싣지 않아 상세 ≤40KB. 번들 스크립트가 아니라 정적 파일: 상세 HTML ≤40KB(AC-10)를 지키고 /pro/는 스크립트 0이라 제외.
// 같은 규칙을 src/application/bridgeChannel.ts·domain/bridge.ts와 dist 시험으로 맞춘다.
import { CHANNEL_RULES } from '../domain/visitor.ts';

/** 「맨 위로」 — 위로 올리는 스크롤에 나타난다. 열린 직후 1초의 복원 스크롤만 뺀다 */
export const TO_TOP_SCRIPT = "(function(){if(typeof document==='undefined'||!document.querySelector)return;var b=document.querySelector('.to-top');if(!b)return;var set=function(v){if(v){var bar=document.querySelector('.cta-bar:not([hidden])');if(bar&&bar.offsetHeight){b.style.bottom=(bar.offsetHeight+16)+'px';}else{b.style.bottom='';}}b.hidden=!v;};var y0=window.scrollY,vh=window.innerHeight,u=0,t0=Date.now();['touchstart','touchmove','wheel','keydown','pointerdown'].forEach(function(n){window.addEventListener(n,function(){u=Date.now()},{passive:true})});window.addEventListener('scroll',function(){var y=window.scrollY;if(y<=vh||y>y0)set(false);else if(y<y0&&Date.now()-t0>1000)set(true);y0=y},{passive:true});b.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'});set(false)})})();";

export function doorScript(): string {
  const rules = JSON.stringify(CHANNEL_RULES);
  return `var rules=${rules};
(function(){
      function ch(){var s=null;try{s=sessionStorage.getItem('gk_ch')}catch(e){}if(s)return s;var r=document.referrer,c='direct';if(r){try{var h=new URL(r).hostname;if(h===location.hostname){c='direct'}else{c='other';for(var i=0;i<rules.length;i++){if(new RegExp(rules[i][1]).test(h)){c=rules[i][0];break}}}}catch(e){c='other'}}try{sessionStorage.setItem('gk_ch',c)}catch(e){}return c}
      function page(){if(document.querySelector('[data-bridge-closed]'))return'closed';var lp=location.pathname;return lp==='/'?'home':/^\\/pro\\/?$/.test(lp)?'pro':/^\\/g\\/[^/]+\\/read\\/?$/.test(lp)?'read':/^\\/g\\/[^/]+\\/?$/.test(lp)?'detail':'other'}
      function withSrc(url,pg,c){try{var u=new URL(url);if(u.hostname!=='toss.onelink.me')return url;var add='src=web_'+pg+'&ch='+c;['af_dp','deep_link_value'].forEach(function(k){var v=u.searchParams.get(k);if(!v||v.indexOf('intoss:'+'//')!==0||/[?&]src=web_/.test(v))return;u.searchParams.set(k,v+(v.indexOf('?')>=0?'&':'?')+add)});return u.toString()}catch(e){return url}}
      document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[data-intent="/intent/app-card"]');if(!a)return;var pg=page(),c=ch(),dev=/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent)?'mobile':'pc';var t=/[?&]gk_test=(?:1|true)(?:&|$)/i.test(location.search)||/(?:^|;\\s*)gk_test=(?:1|true)(?:;|$)/i.test(document.cookie);var p='/intent/app-card?action=cta_click&device='+dev+'&page='+pg+'&src='+c+(t?'&gk_test=1':'');try{window.va&&window.va('pageview',{route:'/intent/cal',path:p})}catch(x){}var h=a.getAttribute('href')||'',n=withSrc(h,pg,c);if(n!==h)a.setAttribute('href',n)});
    })();
(function(){if(typeof document==='undefined'||!document.images)return;var mark=function(i){i.setAttribute('data-broken','1')};document.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='IMG')mark(t)},true);var sweep=function(){for(var i=0,m=document.images;i<m.length;i++)if(m[i].complete&&m[i].naturalWidth===0&&m[i].getAttribute('src'))mark(m[i])};sweep();addEventListener('load',sweep)})();
${TO_TOP_SCRIPT}`;
}
