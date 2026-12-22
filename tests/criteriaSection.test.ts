import { describe,it,expect } from 'vitest';
import { structuredRules } from '../scripts/criteria-section.ts';
import { verifyAll } from '../scripts/criteria-verify-lib.ts';
const make=(rows:string[])=>'<article id="judging-criteria"><h3>Judging Criteria</h3><ul>'+rows.map(x=>'<li><strong>'+x+'</strong><br>Why?</li>').join('')+'</ul></article>';
const original=make(['Art &amp; Design','Technical implementation']);
describe('원문에 구조화된 심사표',()=>{
  it('심사표 한 개, 모든 행의 이름과 순서, 배점은 합이 100인 경우만 읽는다',()=>{
    expect(structuredRules(original)).toEqual([{name:'Art & Design',weight:null},{name:'Technical implementation',weight:null}]);
    expect(structuredRules(make(['Impact - 30%','Creativity (70%)'])).map(x=>x.weight)).toEqual([30,70]);
    expect(structuredRules(make(['Art','Design']).replace('Why?','20% Works').replace('Why?','80% Original'))).toEqual([{name:'Art',weight:20},{name:'Design',weight:80}]);
    for(const bad of [original+original,original.replace('judging-criteria','prizes'),make(['Score']),make(['Design','Design']),make(['One - 50%','Two']),make(['One (40%)','Two (30%)']),make(['Eligibility','TBD']),original.replace('<strong>','<span>'),make(['Design','Round 2']),make(['Impact','Judging Criteria'])])expect(structuredRules(bad)).toEqual([]);
  });
  it('두 번째 판독이 빠지거나 다른 항목·순서로 읽으면 공식이 되지 않는다',async()=>{
    const c={slug:'game',text:'Art & Design Why? Technical implementation Why?',rules:[structuredRules(original)]};
    for(const response of [null,[],['Technical implementation','Art & Design'],['Art','Technical implementation'],['Art & Design','Not found']]){
      const {file}=await verifyAll([c],{},async()=>response);expect(file.game.agree).toBe(false);
    }
    const {file}=await verifyAll([c],{},async()=>['Art & Design','Technical implementation']);
    expect(file.game.verified.items).toEqual(c.rules[0]);
  });
});

import { koreanCriteria } from '../scripts/criteria-section.ts';
describe('국문 심사표의 전체 항목을 원문 순서로 읽는다',()=>{
  it('배점표는 합계와 각 항목이 일치해야 하며 가운데점과 공백을 보존한다',()=>{
    const text='● 심사 방법 - 주제·기획 : 30점 - 작품 완성도 : 70점 - 총점 : 100점 ● 시상';
    expect(koreanCriteria(text)).toEqual([{name:'주제·기획',weight:30},{name:'작품 완성도',weight:70}]);
    for(const bad of [text+text,text.replace('70점','60점'),text.replace('70점','우대'),text.replace('총점','기타'),text.replace('주제·기획','작품 완성도')])
      expect(koreanCriteria(bad)).toEqual([]);
  });
  it('서술형 문항의 질문과 평가 이름, 괄호 안 쉼표, 구분선, 지원 내용을 구별한다',()=>{
    const cases=[
      ['심사기준 - 완성도(영상미) : 화면 구성이 좋은가? - 주제 적합성 : 주제를 살렸나? 시상내역 대상 1명',['완성도(영상미)','주제 적합성']],
      ['심사 기준: 구성(전체 흐름), 반응(댓글, 조회수) - 유의사항',['구성','반응']],
      ['[심사 기준] 교육과정 연계 / 교수·학습 설계 / 수업의 가치 ■ 시상',['교육과정 연계','교수·학습 설계','수업의 가치']],
      ['평가항목: 사업성, 투자 이력 등을 종합적으로 고려 지원내용 200만원',['사업성','투자 이력']],
    ] as const;
    for(const [text,names] of cases)expect(koreanCriteria(text).map(x=>x.name)).toEqual(names);
    for(const bad of ['[심사 기준] 작품 / 기타(30점) ■ 시상','[심사 기준] 작품 / 작품 ■ 시상','심사기준 - 기획 : 좋은가? - 기타 시상내역','심사 기준: 부문(설명), 평가(설명) - 심사 기준: 추가'])expect(koreanCriteria(bad)).toEqual([]);
  });
});
