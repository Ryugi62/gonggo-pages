import { allListings, today, nowHM } from '../../adapters/site/data.ts';
import { isClosed } from '../../domain/freshness.ts';
export function GET(){
  return Response.json(allListings.flatMap(l=>{
    if(l.rolling)return [];
    if(isClosed(l,today,nowHM))return [[l.slug,'closed',null]];
    if(!l.deadline)return []; const last=l.tracks?.at(-1);
    return [[l.slug,last?.deadline??l.deadline,last?last.time:l.deadlineTime]];
  }));
}
