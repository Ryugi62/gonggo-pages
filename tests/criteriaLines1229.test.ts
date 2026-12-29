// SPEC §116 — 심사 기준 인용을 원문의 줄과 표 행 자리에서 나눈다
import { describe, expect, it } from 'vitest';
import { withCriteriaLines } from '../src/adapters/criteriaLinesFile.ts';
import { detailBodyBlocks } from '../src/application/detailBody.ts';
import { markedLines } from '@gonggokok/core';
import { criteriaLines } from '../src/domain/criteriaLines.ts';

const SANGJU = `<p>● 심사 방법</p><table><tbody><tr><th>평가항목</th><th>배점</th><th>심사내용</th></tr>
<tr><td>정체성 및 기획력</td><td>30</td><td>축제의 방향성과 전체 기획의 완성도</td></tr>
<tr><td>독창성</td><td>10</td><td><p>상주만의 차별화된</p><p>아이디어</p></td></tr>
<tr><td>합계</td><td>100</td><td>총 100점</td></tr></tbody></table><p>● 유의 사항</p>`;

describe('SPEC §116 심사 기준 줄', () => {
  it('AC-116-1 표는 한 행이 한 줄이고 숫자 칸은 표의 머리글로 부른다', () => {
    expect(criteriaLines('배점 심사내용 정체성 및 기획력 30 축제의 방향성과 전체 기획의 완성도 독창성 10 상주만의 차별화된 아이디어 합계 100 총 100점 \u200b', SANGJU)).toEqual([
      '정체성 및 기획력 · 배점 30 · 축제의 방향성과 전체 기획의 완성도', '독창성 · 배점 10 · 상주만의 차별화된 아이디어', '합계 100 · 총 100점']);
  });
  it('% 가 붙은 칸은 머리글을 되풀이하지 않는다', () => {
    expect(criteriaLines('Criteria Weightage Innovation 20% Impact 80% Total 100%', '<table><tr><td>Criteria</td><td>Weightage</td></tr><tr><td>Innovation</td><td>20%</td></tr><tr><td>Impact</td><td>80%</td></tr><tr><td>Total</td><td>100%</td></tr></table>'))
      .toEqual(['Innovation · 20%', 'Impact · 80%', 'Total · 100%']);
  });
  it('AC-116-2 문단과 목록은 원문 줄대로, 글머리표만 뗀다', () => {
    expect(criteriaLines('창의성 40점 - 실용성 : 30점 - 영향력 : 30점', '<p>심사: </p><p>- 창의성 40점<br>- 실용성 : 30점</p><p>- 영향력 : 30점</p>')).toEqual(['창의성 40점', '실용성 : 30점', '영향력 : 30점']);
    expect(criteriaLines('Impact Does it help? Design Is it clear?', '<ul><li><strong>Impact</strong><br>Does it help?</li><li><strong>Design</strong><br>Is it clear?</li></ul>')).toEqual(['Impact · Does it help?', 'Design · Is it clear?']);
  });
  it('AC-116-3 원문과 글자가 안 맞거나 나눌 자리가 없으면 손대지 않는다', () => {
    expect(criteriaLines('창의성 40점, 실용성 60점', '<p>독창성 40점</p>')).toBeNull();
    expect(criteriaLines('창의성 40점, 실용성 60점', '<p>창의성 40점, 실용성 60점</p>')).toBeNull();
  });
  it('끝이 잘린 인용은 잘린 표시를 남긴다', () => {
    expect(criteriaLines('창의성 40점 - 실용성 및 확…', '<p>- 창의성 40점</p><p>- 실용성 및 확장성 60점</p>')).toEqual(['창의성 40점', '실용성 및 확…']);
  });
  it('unstop 자료 꼴(두 번 감싼 글)도 읽는다', () => {
    expect(criteriaLines('Quality & Style 40% Idea 60%', JSON.stringify({ data: { competition: { title: 'x', details: '<ul><li>Quality &amp;amp; Style 40%</li><li>Idea 60%</li></ul>' } } }))).toEqual(['Quality & Style 40%', 'Idea 60%']);
  });
  it('줄표와 따옴표를 달리 옮긴 인용도 원문 줄에 맞춘다', () => {
    expect(criteriaLines('Novelty - 20% Team\'s Pitch - 80%', '<ul><li><p>Novelty &ndash; 20%</p></li><li><p>Team&rsquo;s Pitch &ndash; 80%</p></li></ul>')).toEqual(['Novelty – 20%', 'Team’s Pitch – 80%']);
  });
  it('unstop 인용이 뒤의 상금 칸까지 이어져도 맞춘다', () => {
    expect(criteriaLines('Idea 60% Style 40% Win 100 in…', JSON.stringify({ data: { competition: { details: '<table><tr><th>Criteria</th><th>Weightage</th></tr><tr><td>Idea</td><td>60%</td></tr><tr><td>Style</td><td>40%</td></tr></table>', overall_prizes: 'Win 100 in cash' } } }))).toEqual(['Idea · 60%', 'Style · 40%', 'Win 100 in…']);
  });
  it('배점만 홀로 한 줄이면 앞 이름에 붙인다', () => {
    expect(criteriaLines('Use of Data 30% Impact 70%', '<div>Use of Data</div><div>30%</div><div>Impact</div><div>70%</div>')).toEqual(['Use of Data · 30%', 'Impact · 70%']);
  });
  it('AC-116-4 원문을 못 맞추면 목록 표시와, 더해서 100인 비율에서만 나눈다', () => {
    expect(markedLines('주제 이해 30점 - 창의성 40점 - 완성도 30점')).toEqual(['주제 이해 30점', '창의성 40점', '완성도 30점']);
    expect(markedLines('① 완성도 ② 가능성 ③ 창의성')).toEqual(['① 완성도', '② 가능성', '③ 창의성']);
    expect(markedLines('Best AI Use 25% Impact 25% Coding 50%')).toEqual(['Best AI Use 25%', 'Impact 25%', 'Coding 50%']);
    for (const q of ['창의성, 완성도 - 전달력', 'A 20% B 20% C 20%', '40% 상상력 / 30% 완성도 / 30% 스토리', 'Idea - the plan - the pitch']) expect(markedLines(q)).toEqual([q]);
  });
  it('AC-116-5 상세와 앱 글은 나눈 줄을 쓰고, 인용이 바뀌면 옛 줄을 쓰지 않는다', () => {
    const table = { u: { q: '창의성 40 완성도 60', lines: ['창의성 · 배점 40', '완성도 · 배점 60'] } };
    const kit = withCriteriaLines({ criteriaQuote: '창의성 40 완성도 60', source: 'u' }, table);
    expect(detailBodyBlocks({ quote: null, kit })).toEqual([{ kind: 'criteria', lines: table.u.lines }]);
    expect(withCriteriaLines({ criteriaQuote: '창의성 50 완성도 50', source: 'u' }, table)).toEqual({ criteriaQuote: '창의성 50 완성도 50', source: 'u' });
  });
  it('AC-116-6 기업마당 화면 글은 심사 기준으로 싣지 않는다', () => {
    expect(detailBodyBlocks({ quote: null, kit: { criteriaQuote: '증빙서류 목록.hwpx 바로보기 다운로드 정보에 만족하셨나요? 1점 2점 3점' } })).toEqual([]);
  });
  it('문의 이름과 전화, 문장 가운데 줄바꿈, 앞에 남은 쌍점', () => {
    expect(criteriaLines('Creativity Skill Impact FOR QUERIES CONTACT Kim ( 99999 11111 )', '<p>Judging: Creativity</p><p>Skill</p><p>Impact</p><p>FOR QUERIES CONTACT</p><p>Kim ( 99999 11111 )</p>')).toEqual(['Creativity', 'Skill', 'Impact']);
    expect(criteriaLines('Originality (50%): Innovation, practicality, and relevance of the business idea. Pitch (50%)', '<p>Originality (50%): Innovation, practicality, and relevance of the<br>business idea.<br>Pitch (50%)</p>')).toEqual(['Originality (50%): Innovation, practicality, and relevance of the business idea.', 'Pitch (50%)']);
  });
});
