// SPEC §85 AC-85-10 — 12/27 검수: 이름이 건립·통계·홍보인 사업과 「신청 없음」 글은 신청 근거가 아니다
import { describe, expect, it } from 'vitest';
import { judgeApply, readMethod, type YouthPolicy } from '../scripts/youth-apply-lib.ts';

const DAY = '2026-12-27';
const j = (PLCY_NM: string, PLCY_APLY_MTHD_CN: string) => judgeApply({ PLCY_NM, APLY_PRD_SE_CD: '상시', PLCY_APLY_MTHD_CN } as YouthPolicy, [], DAY).kind;

describe('이름이 신청할 것 없는 사업이면 신청 방법 글보다 이름을 먼저 본다', () => {
  it.each([
    ['청년센터 건립사업', '별도 신청 없음'],
    ['청년 통계 작성', '신청 불필요'],
    ['청년정책 홍보사업', '시 홈페이지 게시'],
    // 온통청년 실제 상시 정책(12/27 목록)
    ['산업단지 청년문화센터 건립', '한국산업단지공단 각 지역본부․지사 구조고도화 담당부서 이메일 및 전자문서 접수'],
    ['청년농업인 지원정책 홍보', '「충남청년농부」카카오톡 채널, 유튜브, SNS를 통한 다양한 농업 관련 지원, 실질적 정보 얻을 수 있음'],
    ['청년 정신건강 관리 협력·홍보체계 구축·운영', '제출 서류 구비 후 충남광역정신건강복지센터 대표 메일(chmhc@daum.net)로 제출'],
    ['청년 귀환 채널구축 사업(고향올래)', '프로그램별 별도 접수(홈페이지 참조)'],
    ['청년바다마을 조성', '청년 입주자 모집 시 해당 지자체의 모집공고에 따라 신청 ※ 현재 마을 조성 단계로, 모집 시기와 신청방법은 추후 별도 공고 예정'],
  ])('%s + %s → 안 실음', (n, m) => expect(j(n, m)).not.toBe('open'));
  it('신청하는 누리집과 신청이 함께 적힌 것은 싣는다', () => {
    expect(j('유연근무 확대 등 일가정 양립 기업 환경 조성', '고용24(https://www.work24.go.kr)를 통해 신청 신청요건 등은 고용노동부 일생활균형 홈페이지를 통해 확인')).toBe('open');
    expect(j('클린사업장 조성지원 사업', '온라인(산업안전포털, https://portal.kosha.or.kr/)을 통한 상시 신청, 접수')).toBe('open');
  });
});

describe('신청이 없다고 적은 글', () => {
  it.each(['별도 신청 없음', '신청 불필요', '별도 접수 없이 자동 지급', '신청 절차 없음'])('%s → none', (t) => expect(readMethod(t)?.kind).toBe('none'));
  it.each([['방문 신청 불필요, 복지로 온라인 신청', 'open'], ['온라인 신청(서류 제출 불필요)', 'open']])('%s → %s', (t, k) => expect(readMethod(t)?.kind).toBe(k));
  it('홈페이지 게시는 신청하는 곳이 아니다', () => expect(readMethod('시 홈페이지 게시')).toBeNull());
});
