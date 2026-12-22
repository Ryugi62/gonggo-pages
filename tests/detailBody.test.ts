import { describe, it, expect } from 'vitest';
import { detailBodyBlocks, splitBody, trimPage } from '../src/application/detailBody.ts';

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

describe('splitBody (SPEC §66)', () => {
  const l = (i: number) => `${i}번째 줄은 이 공고에만 있는 내용을 담고 있어요`;
  it('앞 세 줄은 보이고 나머지는 접는다, 한 줄만 남으면 접지 않는다', () => {
    expect(splitBody([1, 2, 3, 4, 5].map(l), null)).toEqual({ lead: [1, 2, 3].map(l), rest: [4, 5].map(l) });
    expect(splitBody([1, 2, 3, 4].map(l), null).rest).toEqual([]);
  });
  it('자격 칸에 이미 있는 줄은 되풀이하지 않는다', () => expect(splitBody([l(1), l(2)], `지원 자격: ${l(1)}`).lead).toEqual([l(2)]));
});

describe('trimPage (SPEC §66)', () => {
  const page = `<main><details class="fold body-more" data-x><summary>더 보기</summary><p class="sub">하나</p><p class="sub">둘</p></details><p>끝</p></main>`;
  it('한도 안이면 그대로, 넘치면 접은 칸의 뒤 줄부터, 다 덜면 칸째', () => {
    expect(trimPage(page, 1000)).toBe(page);
    const n = new TextEncoder().encode(page).length;
    expect(trimPage(page, n - 1)).toBe(page.replace('<p class="sub">둘</p>', ''));
    expect(trimPage(page, 30)).toBe('<main><p>끝</p></main>');
  });
});
