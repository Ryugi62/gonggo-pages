import {it,expect} from 'vitest';
import {canApply} from '../src/application/canApply.ts';
import {openBody} from './_openBody.ts';
import {allListings} from '../src/adapters/site/data.ts';
const modes=['student','jobseeker','worker','prefounder','founder'];
const who=['대학생','취업 준비생','직장인','예비창업자','중소기업'];
it.each(modes)('AC-114-6 남은 조건 %s',situation=>{
 const n=modes.indexOf(situation);
 const say=(q:string)=>canApply({name:'공모',eligibilityQuote:q,clauses:[],constraints:{minAge:null,maxAge:null,region:null,business:null,studentOnly:false,open:true}} as never,{situation},q).line;
 for(const [i,x] of ['서울시 소재','제조업 종사','상시 직원 5명 이상','연 매출 1억원 이하','업력 3년 이내'].entries()){
 expect(say([who[n],'전국민 누구나','누구나','제한 없음','대한민국 국민 누구나'][i]!)).toBe('낼 수 있어요');
 expect(say([x+' '+who[n],who[n]+', '+x,who[n]+' ('+x+')',who[n]+' · '+x,'지원대상: '+x+' '+who[n]][i]!)).toBe('공고문에서 확인해 주세요');
 }
});
it.each('2026-90c43c22 2026-424c8944 2026-tech-trade-on-30e69a95 2026-tech-trade-on-e07177fc 2026-2e4f3d17 g-d3f12d43 2026-65821d05 kpr-24-kpr-pr-e4e05e1e'.split(' '))('AC-114-6 %s',s=>{
 if(s.startsWith('kpr')&&!openBody(s))return; // 이 답은 옮긴 글로 정한다. 마감돼 글이 치워지면 볼 것이 없다
 const l=allListings.find(x=>x.slug===s)!;
 expect(canApply(l as never,{situation:s.startsWith('kpr')?'student':s.startsWith('g-')?'prefounder':'founder'},l.eligibilityQuote).line).toBe(/kpr|65821/.test(s)?'낼 수 있어요':'공고문에서 확인해 주세요');
});
it.each([`AI 영상과 숏폼 제작에 관심 있는 누구나! 개인 또는 팀 참가 가능 (최대 3인)`, `Eligibility: All`, `국내 중소ㆍ중견기업 대상`, `중ㆍ소기업, 소상공인`])(`AC-114-6 추가 제한 없는 대상 %s`,q=>{expect(canApply({name:`공모`,eligibilityQuote:q,clauses:[],constraints:{minAge:null,maxAge:null,region:null,business:[`사업자`],studentOnly:false,open:false}} as never,{situation:`founder`},q).line).toBe(`낼 수 있어요`)});
