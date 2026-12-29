const iso=(d:Date)=>d.toISOString().slice(0,10);
export function plus(day:string,n:number){
 const d=new Date(day); d.setUTCDate(d.getUTCDate()+n); return iso(d);
}
export function calendarRange(today:string){
 const first=new Date(today.slice(0,7)+'-01');
 const months=[0,1,2].map(i=>iso(new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+i,1))).slice(0,7));
 return {months,start:plus(today,-new Date(today).getUTCDay()),last:iso(new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+3,0)))};
}
export function ribbon(name:string){
 const bare=name.replace(/[《》〈〉「」『』【】‘’“”()（）\[\]{}]/gu,'').trim();
 return bare.replace(/^(?:(?:20\d{2}년?도?|제?\s*\d+회)\s*)+/u,'').trim()||name;
}
export function previews<T extends {name:string}>(list:T[]){
 const names=new Set<string>(), out:T[]=[];
 for(const row of list){
  const key=ribbon(row.name).toLowerCase().replace(/[^\p{L}\p{N}]/gu,'').slice(0,12);
  if(names.has(key))continue; names.add(key); out.push(row); if(out.length===2)break;
 }
 return out;
}
export interface Entry {slug:string;deadline:string|null;shelf?:string;prize?:string|null}
export function byDay<T extends Entry>(list:T[],saved:Set<string>,only:boolean,today:string){
 const days:Record<string,T[]>={};
 const rank=(r:T)=>saved.has(r.slug)?0:['기업 지원','소상공인'].includes(r.shelf??'')?3:r.prize?1:2;
 for(const r of list)if(r.deadline && r.deadline>=today && (!only||saved.has(r.slug)))(days[r.deadline]??=[]).push(r);
 for(const rows of Object.values(days))rows.sort((a,b)=>rank(a)-rank(b));
 return days;
}
