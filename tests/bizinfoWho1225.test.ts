import { describe, expect, it } from 'vitest';
import { bizinfoWho } from '../src/domain/bodyElig.ts';

// 12/25 검수: 부산 10차 자금지원 자격이 창업자로만 나왔다. 기업마당 사업개요는 「목적 / ☞ 지원대상 / ☞ 지원내용」 틀이다
const BIZ = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000126643';
describe('기업마당 사업개요의 지원대상 줄', () => {
  it('둘째 줄을 지원대상으로 읽는다', () => {
    expect(bizinfoWho(BIZ, ['「부산광역시 중소기업육성기금 조례」 제10조에 따라 … 공고합니다.', '부산시 소재 소기업ㆍ소상공인', '이차보전, 저금리 융자, 특례보증 지원'])).toEqual(['부산시 소재 소기업ㆍ소상공인']);
  });
  it('다른 사이트, 이름표 묶음이 있는 글, 돈 줄, 공고 설명 줄은 읽지 않는다', () => {
    expect(bizinfoWho('https://linkareer.com/activity/1', ['a', '부산시 소재 소기업', 'c'])).toEqual([]);
    expect(bizinfoWho(BIZ, ['a', '## 지원대상', '부산 소상공인'])).toEqual([]);
    expect(bizinfoWho(BIZ, ['a', '업체당 3억원 이내 지원', 'c'])).toEqual([]);
    expect(bizinfoWho(BIZ, ['a', '본 공고는 기존 센터의 BI 전환을 위한 것으로', 'c'])).toEqual([]);
    expect(bizinfoWho(BIZ, ['a', '부산 소상공인'])).toEqual([]);
  });
});
