import {test,expect} from 'vitest';
import {calendarRange,ribbon,previews,byDay} from '../src/domain/deadlineCalendar.ts';
test('AC-CAL-1 연말과 윤년',()=>{
 expect(calendarRange('2026-12-29')).toEqual({start:'2026-12-27',last:'2027-02-28',months:['2026-12','2027-01','2027-02']});
 expect(calendarRange('2023-12-31').last).toBe('2024-02-29');
});
test('AC-CAL-1 이름과 중복',()=>{
 expect(['《열한 계단》','‘프로그램’','(참가비 있음)','2027년 제14회 한복쇼모델'].map(ribbon)).toEqual(['열한 계단','프로그램','참가비 있음','한복쇼모델']);
 expect(previews([{name:'2027년 제14회 한복쇼모델'},{name:'한복쇼모델'},{name:'다른 공고'}]).map(x=>x.name)).toEqual(['2027년 제14회 한복쇼모델','다른 공고']);
});
test('AC-CAL-1 저장과 상시',()=>{
 const rows=['a','b','c','d'].map(slug=>({slug,deadline:slug==='c'?null:'2027-01-10',prize:slug==='b'?'상금':''}));
 expect(byDay(rows,new Set(['d']),false,'2026-12-29')['2027-01-10'].map(x=>x.slug)).toEqual(['d','b','a']);
});
