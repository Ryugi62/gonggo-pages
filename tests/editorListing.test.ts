import {it,expect} from 'vitest';
import {editorListing,draftGate} from '../src/application/draftEditor.ts';
const raw={slug:'a',name:'공모전',category:'공모전',url:'https://example.org',aiUse:'ALLOWED'};
it('다른 공고의 원문으로 편집기를 열지 않는다',()=>{
  for(const d of [null,{slug:'b',raw},{slug:'a',raw:{...raw,slug:'b'}},{slug:'a',raw:{...raw,url:'javascript:void(0)'}}])expect(editorListing(d,'a')).toBeNull();
});
it('요약, 원문, kit 중 하나라도 금지면 초안 생성을 막는다',()=>{
  for(const d of [{aiUse:'FORBIDDEN',raw},{aiUse:'ALLOWED',raw:{...raw,aiUse:'FORBIDDEN'}},{raw:{...raw,kit:{aiBanQuote:'AI 금지'}}}]){
    const x=editorListing({slug:'a',...d},'a')!;
    expect(draftGate(x,{criteria:['주제']})).toBe('ai_forbidden');
  }
});
