import { describe, it, expect } from 'vitest';
import { dedupeClauses } from '../src/domain/clause.ts';

describe('AC-115 조항 판독은 자격 원문을 되풀이하지 않는다', () => {
  const elig = '지원자격 : 감귤 요리에 관심이 있는 누구나 (개인 또는 2인 이하 팀) 공모주제 : 감귤을 활용한 모든 요리 모집기간 : 2026.10.19.~2026.11.2. 18시까지';
  it('말줄임만 다른 같은 문장은 뺀다, AI 사용 조항은 남긴다', () => {
    const cs = [{ kind: 'TEAM', quote: elig + '…' }, { kind: 'AI_USE', quote: elig }, { kind: 'DUPLICATE_AWARD', quote: '다른 대회 수상작은 낼 수 없어요' }];
    expect(dedupeClauses(cs, elig).map((c) => c.kind)).toEqual(['AI_USE', 'DUPLICATE_AWARD']);
  });
  it('앞말 + 자격 원문 꼴(12/08 평창 사회보험료)은 겹친 부분을 잘라 앞말 원문만 남긴다', () => {
    const e = '- 지원조건 : 근로자의 월 평균 보수 270만원 미만, 1개월 이상 고용유지, 신청일부터 최저임금 준수 및 지원 대상 근로자는 정부 두루누리 사회보험 지원을 받고 있어야 함(최대 3년) ☞ 두루누리 지원';
    const cs = [{ kind: 'ELIGIBILITY', quote: '도내 소재 근로자 수가 10인 미만인 사업장(사업주) - 지원조건 : 근로자의 월 평균 보수 270만원 미만, 1개월 이상 고용유지, 신청일부터 최저임금 준수 및 지원 대상 근로자는 정부 두루누리 사회보험 지원을 받고 있어야 함(최대 3년)' }];
    expect(dedupeClauses(cs, e).map((c) => c.quote)).toEqual(['도내 소재 근로자 수가 10인 미만인 사업장(사업주)']);
  });
  it('겹친 부분을 자르고 남는 앞말이 10자 미만이면 뺀다', () => {
    const cs = [{ kind: 'TEAM', quote: '※ ' + elig }];
    expect(dedupeClauses(cs, elig)).toEqual([]);
  });
  it('자격 인용이 없으면 그대로', () => {
    const cs = [{ kind: 'TEAM', quote: 'a' }];
    expect(dedupeClauses(cs, null)).toEqual(cs);
  });
});
