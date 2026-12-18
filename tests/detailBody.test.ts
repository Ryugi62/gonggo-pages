import { describe, it, expect } from 'vitest';
import { detailBodyBlocks } from '../src/application/detailBody.ts';

// SPEC §64 연결 — 상세 한 건의 자료(kit·prep)에서 고유 본문 블록을 만든다. 원문 부분 문자열만.
const quote = '창업 초기 청년 수산업 경영인의 안정적인 어촌 정착을 지원하는 사업입니다. 심사: 사업성 30점, 지속가능성 70점';
describe('detailBodyBlocks', () => {
  it('kit 요약·심사 기준·prep 제출물이 있으면 블록이 요약→심사→준비물 순서로 나온다', () => {
    const b = detailBodyBlocks({ quote: '지원 자격: 청년 수산업 경영인', kit: { purposeQuote: '창업 초기 청년 수산업 경영인의 안정적인 어촌 정착을 지원하는 사업입니다.', criteriaQuote: '사업성 30점, 지속가능성 70점', judgesQuote: null }, prep: { judging: null, deliverable: null } });
    expect(b.map((x) => x.kind)).toEqual(['summary', 'criteria']);
  });
  it('자료가 없으면 빈 배열(블록 0)', () => {
    expect(detailBodyBlocks({ quote, kit: undefined, prep: undefined })).toEqual([]);
  });
  it('자격 인용으로 이미 보이는 문장은 다시 싣지 않는다(중복 본문은 고유 본문이 아니다)', () => {
    const b = detailBodyBlocks({ quote, kit: { purposeQuote: '창업 초기 청년 수산업 경영인의 안정적인 어촌 정착을 지원하는 사업입니다. 심사: 사업성 30점, 지속가능성 70점', criteriaQuote: null, judgesQuote: null }, prep: undefined });
    expect(b).toEqual([]);
  });
  it('준비물 칸(제출물)은 prep.deliverable에서 나온다', () => {
    const b = detailBodyBlocks({ quote: null, kit: undefined, prep: { judging: null, deliverable: '온라인 신청 폼(구글폼)에 참가 서류' } });
    expect(b).toEqual([{ kind: 'prep', lines: ['온라인 신청 폼(구글폼)에 참가 서류'] }]);
  });
});
