import {byDay,calendarRange,plus,previews,ribbon,type Entry} from '../domain/deadlineCalendar.ts';
import {SHELF_COLOR,SHELF_TOPICS,isShelfTopic} from './shelfRows.ts';
import './deadlineView.css';
const holidays:Record<string,string>={'2027-02-06':'설 연휴','2027-02-07':'설날','2027-02-08':'설 연휴','2027-02-09':'대체공휴일'};
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll(String.fromCharCode(34),'&quot;');
const week='일월화수목금토';
const label=(d:string)=>`${Number(d.slice(5,7))}월 ${Number(d.slice(-2))}일 ${week[new Date(d).getUTCDay()]}요일`;
const colour=(s:string)=>SHELF_COLOR[isShelfTopic(s)?s:'그 밖'];
const dot=(s:string)=>`<i class=spot style="--c:${colour(s)}"></i>`;
type Item=Entry & {name:string;deadlineTime?:string|null};
type Choice={open:boolean;saved:boolean;day:string;month:string;sheet?:boolean;previous?:string;filter?:string;offset?:number;limit?:number};
export function deadlineView<T extends Item>(box:HTMLElement,today:string,mark:(el:HTMLElement,row:T)=>void,org:(row:T)=>string,persist:()=>void){
 const {months,start,last}=calendarRange(today), phone=matchMedia('(max-width:760px)');
 const get=(q:string)=>box.querySelector<HTMLElement>(q)!;
 const grid=get('.cal-grid'),panel=get('.cal-panel'),menu=get('.cal-menu'),topic=get('[data-calendar-topic]');
 let state:Choice, days:Record<string,T[]>={},dates:string[]=[],focusDay='',saved=new Set<string>();
 const at=(d:string)=>days[d]??[];
 function cell(d:string){
  const list=at(d),n=list.length,first=d.endsWith('-01'),m=Number(d.slice(5,7)),num=Number(d.slice(-2)),items=previews(list);
  const title=esc([label(d)+' 마감 '+n+'건',...items.map(x=>x.name)].join(', '));
  return `<button class=cal-cell ${d<today?'disabled':''} data-day=${d} aria-label="${title}"><span class=cal-date><span class="${d===today?'now':''}">${first?`<span class=long>${m}월 1일</span><span class=short>${m}/1</span>`:num}</span><i>${n?n+'건':''}</i></span>${items.map(x=>`<span class="band ${saved.has(x.slug)?'saved':''}" style="--c:${colour(x.shelf??'')}"><span>${ribbon(x.name).split(/ +/).map(word=>`<span class=cal-word>${esc(word)}</span>`).join(' ')}</span></span>`).join('')}<span class=cal-n>${n||''}</span><span class=dots>${[...new Set(list.map(x=>x.shelf??'그 밖'))].slice(0,3).map(dot).join('')}</span></button>`;
 }
 function selection(){
  for(const b of grid.querySelectorAll<HTMLButtonElement>('[data-day]')){
   b.setAttribute('aria-pressed',String(b.dataset.day===state.day&&(!phone.matches||state.sheet===true)));
   b.tabIndex=b.dataset.day===focusDay?0:-1;
  }
 }
 function drawPanel(){
  selection(); panel.hidden=phone.matches&&!state.sheet; if(panel.hidden){grid.classList.remove('day-scroll');return;}
  const d=state.day,list=at(d),holiday=d.endsWith('-01-01')?'새해 첫날':holidays[d];
  const counts=new Map<string,number>(); for(const r of list){const t=r.shelf??'그 밖';counts.set(t,(counts.get(t)??0)+1);}
  if(!counts.has(state.filter??'')||list.length<=12)state.filter='';
  const rows=state.filter?list.filter(x=>(x.shelf??'그 밖')===state.filter):list;
  const next=dates.find(x=>x>d&&x<=last),limit=state.limit??12;
  panel.innerHTML=`<div class=cal-head><h2>${label(d)}</h2><button data-dismiss aria-label="날짜 목록 닫기">×</button></div><p>${d===today?'오늘 마감':Math.round((Date.parse(d)-Date.parse(today))/86400000)+'일 남음'}, ${list.length}건${holiday?', '+holiday:''}</p>`;
  if(!list.length){panel.insertAdjacentHTML('beforeend',`<div class=cal-empty>이날 끝나는 공고가 없어요${next?`<p>다음 마감은 ${label(next)}, ${at(next).length}건이에요</p><button data-next=${next}>그날 보기</button>`:''}</div>`);return;}
  if(list.length>12)panel.insertAdjacentHTML('beforeend',`<div class=cal-filters>${[['',list.length] as const,...[...counts].sort((a,b)=>b[1]-a[1])].map(([t,n])=>`<button data-sub="${esc(t)}" aria-pressed=${state.filter===t}>${esc(t)||'전체'} ${n}</button>`).join('')}</div>`);
  for(const row of rows.slice(0,limit)){
   const el=document.createElement('div'),t=row.shelf??'그 밖'; el.className='cal-row';
   el.innerHTML=`<a href="/g/${encodeURIComponent(row.slug)}/"><b>${esc(row.name)}</b><span>${dot(t)} ${esc(t)} · ${esc(org(row))}</span>${row.prize||row.deadlineTime?`<small>${esc([row.prize,row.deadlineTime].filter(Boolean).join(' · '))}</small>`:''}</a>`;
   mark(el,row);panel.append(el);
  }
  if(rows.length>limit)panel.insertAdjacentHTML('beforeend',`<button data-extra>더 보기 (${rows.length-limit}건 남음)</button>`);
  panel.scrollTop=state.offset??0;
 }
 // Keep the title outside the scroll area, including when the sheet is closed.
 function fitGrid(){
  if(box.hidden)return;
  const room=innerHeight-grid.getBoundingClientRect().top-4;
  box.style.setProperty('--calendar-room',Math.max(160,Math.floor(room))+'px');
 }
 new ResizeObserver(fitGrid).observe(get('.cal-title'));
 window.addEventListener('resize',fitGrid);
 let monthTarget:{top:number;month:string}|undefined;
 function markMonth(month:string){
  grid.querySelectorAll<HTMLElement>('[data-month]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.month===month)));
 }
 function indicateMonth(month:string){
  monthTarget={top:grid.scrollTop,month};
  markMonth(month);
 }
 function monthOnScroll(){
  if(box.hidden||!get('.cal-bar'))return;
  const top=get('.cal-bar').getBoundingClientRect().bottom;
  if(monthTarget?.top===grid.scrollTop)return markMonth(monthTarget.month);
  monthTarget=undefined;
  const first=[...grid.querySelectorAll<HTMLElement>('[data-week]')].find(r=>r.getBoundingClientRect().bottom>top+r.offsetHeight/2);
  markMonth(grid.scrollTop===0?months[0]:grid.scrollTop+grid.clientHeight>=grid.scrollHeight-1?months[2]:first?plus(first.dataset.week!,6).slice(0,7):months[2]);
 }
 grid.addEventListener('scroll',monthOnScroll,{passive:true});
 function reveal(cell:HTMLElement){
  const r=cell.getBoundingClientRect(),top=get('.cal-bar').getBoundingClientRect().bottom,bottom=grid.getBoundingClientRect().bottom;
  if(r.top<top)grid.scrollTop-=Math.ceil(top-r.top);
  else if(r.bottom>bottom)grid.scrollTop+=Math.ceil(r.bottom-bottom);
 }
 function choose(d:string,jump=false){
  state.day=focusDay=d; state.month=d.slice(0,7); state.sheet=true; state.offset=0; state.limit=12;state.filter='';
  drawPanel();persist();const b=get(`[data-day="${d}"]`);if(!b)return; b.focus({preventScroll:true});
  if(jump)reveal(b);
  if(phone.matches){
   const room=Math.floor(innerHeight-b.getBoundingClientRect().bottom-4);
   panel.style.setProperty("--day-room",room+"px");
   const overlap=panel.offsetHeight-room;
   // Keep the page still. Only the weeks behind the sheet need to move.
   if(get('.cal-title').getBoundingClientRect().top>=0){
    const bar=get('.cal-bar').offsetHeight;
    const week=b.closest<HTMLElement>('[data-week]')!.offsetHeight;
    const available=innerHeight-grid.getBoundingClientRect().top-4;
    const weeks=Math.max(1,Math.floor((available-bar-panel.offsetHeight+1)/week));
    const height=bar+weeks*week;
    panel.style.setProperty('--day-room',Math.floor(available-height)+'px');
    grid.style.setProperty('--week-room',height+'px');
    grid.classList.add('day-scroll');
    grid.scrollTop=week*Math.round(grid.scrollTop/week);
    const selected=b.getBoundingClientRect();
    const top=get('.cal-bar').getBoundingClientRect().bottom;
    const bottom=grid.getBoundingClientRect().bottom;
    if(selected.bottom>bottom)grid.scrollTop+=week*Math.ceil((selected.bottom-bottom)/week);
    else if(selected.top<top)grid.scrollTop-=Math.ceil(top-selected.top);
   }else if(overlap>0)window.scrollBy(0,overlap);
  }
  indicateMonth(state.month);
 }
 function hideMenu(){menu.hidden=true;topic.setAttribute('aria-expanded','false');}
 document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target as Node)&&!topic.contains(e.target as Node))hideMenu()});
 document.addEventListener('keydown',e=>{
  if(box.hidden||e.key!=='Escape'||!document.getElementById('pop-audience')?.hidden)return;
  if(!menu.hidden){hideMenu();topic.focus();}else if(state?.sheet&&phone.matches){state.sheet=false;drawPanel();persist();get(`[data-day="${state.day}"]`)?.focus({preventScroll:true});}else get('[data-close-grid]').click();
 },true);
 grid.onkeydown=e=>{const d=(e.target as HTMLElement).dataset.day,step=({ArrowDown:7,ArrowUp:-7,ArrowLeft:-1,ArrowRight:1} as Record<string,number>)[e.key];if(!step||!d)return;e.preventDefault();const n=plus(d,step);if(n>=today&&n<=last){focusDay=n;selection();const cell=get(`[data-day="${n}"]`);cell.focus({preventScroll:true});reveal(cell);indicateMonth(n.slice(0,7));}};
 panel.onscroll=()=>{if(!panel.hidden){state.offset=panel.scrollTop;persist();}};
 box.addEventListener('click',e=>{
  const b=(e.target as Element).closest('button');if(!b)return;const a=b.dataset;
  if(a.day)choose(a.day);
  if(a.next)choose(a.next,true);
  if(a.month){
   const first=a.month===months[0];
   const row=first?box:get(`[data-day="${a.month}-01"]`)?.closest('[data-week]');
   if(!row)return;
   const y=first?0:grid.scrollTop+row.getBoundingClientRect().top-get('.cal-bar').getBoundingClientRect().bottom;
   grid.scrollTop=Math.round(y);
   // Two months can share the very first week. Respect the explicit choice.
   indicateMonth(a.month);
  }
  if('dismiss' in a){state.sheet=false;drawPanel();persist();}
  if('sub' in a||'extra' in a){const x=get('.cal-filters').scrollLeft;if('extra' in a)state.limit=(state.limit??12)+30;else{state.filter=a.sub;state.limit=12;state.offset=0;}drawPanel();get('.cal-filters').scrollLeft=x;persist();}
  if(b===topic){menu.hidden=!menu.hidden;topic.setAttribute('aria-expanded',String(!menu.hidden));}
  if('pick' in a){hideMenu();topic.focus();}
 });
 return (rows:T[],s:Choice,keys:string[],filter:string)=>{
  state=s;saved=new Set(keys);const base=byDay(rows,saved,s.saved,today);const all=Object.values(base).flat();
  days=filter?byDay(all.filter(x=>(x.shelf??'그 밖')===filter),saved,false,today):base;dates=Object.keys(days).sort();
  const total=dates.reduce((n,d)=>n+at(d).length,0);get('.cal-total').textContent=total.toLocaleString('ko-KR');
  topic.textContent=filter||'주제';topic.setAttribute('aria-pressed',String(!!filter));
  menu.innerHTML=['',...SHELF_TOPICS].map(t=>`<button data-pick="${t}" aria-pressed=${t===filter}>${t?dot(t):''}${t||'전체'}<em>${t?all.filter(x=>(x.shelf??'그 밖')===t).length:all.length}</em></button>`).join('');
  if(!total){grid.scrollTop=0;grid.classList.remove('day-scroll');panel.hidden=true;const empty=s.saved&&!all.length;grid.innerHTML=`<div class=cal-empty>${empty?'아직 저장한 공고가 없어요<p>공고에서 책갈피를 누르면 그 마감만 달력에 모여요</p><button data-saved-only>모든 공고 보기</button>':'고른 조건에 맞는 마감이 없어요<p><button data-clear>조건 풀기</button></p>'}</div>`;return;}
  if(!s.day||s.day>last||s.day<today)s.day=today; if(s.saved&&!at(s.day).length)s.day=dates[0];
  s.month=s.day.slice(0,7);focusDay=s.day;
  const later=dates.filter(d=>d>last).reduce((n,d)=>n+at(d).length,0);
  let html=`<div class=cal-bar><div class=cal-months>${months.map(m=>`<button data-month=${m}>${Number(m.slice(-2))}월 <small>${dates.filter(d=>d.startsWith(m)).reduce((n,d)=>n+at(d).length,0)}</small></button>`).join('')}</div><div class=weekdays>${[...week].map(w=>`<span>${w}</span>`).join('')}</div></div>`;
  for(let d=start;d<=last;d=plus(d,7)){html+=`<div class=cal-week data-week=${d}>`;for(let i=0;i<7&&plus(d,i)<=last;i++)html+=cell(plus(d,i));html+='</div>';}
  grid.classList.toggle('few',dates.every(d=>at(d).length<=3));
  monthTarget=undefined;
  grid.innerHTML=html+(later?`<button data-late>${Number(last.slice(5,7))}월 이후에 끝나는 공고 ${later}건 ›</button>`:'');
  fitGrid();drawPanel();if(s.sheet||s.saved){const cell=get(`[data-day="${s.day}"]`);if(cell)reveal(cell);}monthOnScroll();persist();
 };
}
