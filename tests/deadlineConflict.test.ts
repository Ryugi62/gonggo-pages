import { expect, it } from 'vitest';
import { conflicts, confirmedTerm } from '../scripts/deadline-conflict.ts';
const rows = ['2027-01-24','2027-01-25','2027-01-24'].map((deadline,i)=>({name:'[토마토들] 자소서 꾸미기 공모전',url:'https://example.org/'+i,deadline}));
const text = '작품 모집: 2026년 12월 29일 ~ 2027년 1월 24일 23:59까지 인기 투표: 2027년 1월 25일';
it('목록이 다른 세 곳을 모두 확인하고 작품 모집 시각만 채택한다',()=>{
 const c=conflicts(rows); expect(c.size).toBe(3);
 expect(confirmedTerm(c.get(rows[1]!.url),text)).toMatchObject({deadline:'2027-01-24',time:'23:59'});
 expect(confirmedTerm(c.get(rows[1]!.url),'인기 투표: 2027년 1월 24일 23:59')).toBeNull();
 expect(confirmedTerm(c.get(rows[1]!.url),text+' 별도 접수: 2027년 1월 25일 18:00')).toBeNull();
 expect(conflicts([rows[0]!,{...rows[1]!,name:'다른 공모전'}]).size).toBe(0);
});
