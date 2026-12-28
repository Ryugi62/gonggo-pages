import { describe, expect, it } from 'vitest';
import { detailBodyBlocks } from '../src/application/detailBody';

// §123 상세의 목적 글도 준비 화면과 같은 공용 규칙(trimPurpose)을 거친다. 실제 공고 묶음은 공용 purposeStray.test.ts에 있다
const summary = (purposeQuote: string) => detailBodyBlocks({ quote: null, kit: { purposeQuote } }).find((b) => b.kind === 'summary')?.lines ?? null;
describe('§123 목적 인용의 딴 글', () => {
  it('화면 글만 있으면 칸이 없다', () => {
    expect(summary('붙임의 공고문을 참고하여 , 사회보험료 지원금을 신청해 주시기 바랍니다 . 담당부서 담당부서 사회적경제육성과 연락처 연락처 031-8008-3583 첨부파일 첨부파일 신청하기 목록 AI 상담')).toBeNull();
    expect(summary('Join Whatsapp Community. To Know about TechHybr Founder: Follow Raajeev Anand on Insta')).toBeNull();
  });
  it('뒤에 붙은 위치와 문의만 빼고 목적은 그대로다', () => {
    expect(summary('글로벌 게임시장 진출 잠재력이 있는 우수 중소 게임기업의 발굴 및 육성 ㅇ 위치 : 경기도 성남시 수정구 창업로 54')).toEqual(['글로벌 게임시장 진출 잠재력이 있는 우수 중소 게임기업의 발굴 및 육성']);
    expect(summary('환경 보전 의식을 높이고자 공모전을 엽니다.')).toEqual(['환경 보전 의식을 높이고자 공모전을 엽니다.']);
  });
});
