// 9회차 r1 — 빈 상태 그래픽은 뜻마다 다르게(우체통 📬 하나를 4곳에 돌려쓰지 않는다). 주소는 토스 3D 이모지(200 실측: 4DD·50D·4CC·3C6).
const url = (code: string): string => `https://static.toss.im/3d-emojis/u${code}.png`;
export const EMPTY_GRAPHIC = {
  /** 질문에 답하기 전 — 메모 */
  noAnswers: url('1F4DD'),
  /** 공고를 못 찾음·마감 — 돋보기 */
  missing: url('1F50D'),
  /** 저장한 대회 없음 — 핀 */
  noSaved: url('1F4CC'),
  /** 후기에 고를 대회 없음 — 트로피 */
  noAward: url('1F3C6'),
} as const;

/** 상세 머리 그래픽 — 분류별 3D 이모지 표 한 곳(웹 19회차 r1: 만족도조사 이벤트에도 트로피) */
export const DETAIL_GRAPHIC: Record<string, string> = {
  공모전: url('1F3C6'),
  해커톤: url('1F4BB'),
  지원사업: url('1F4B0'),
  장학: url('1F393'),
  대외활동: url('1F4E3'),
};
export const detailGraphicOf = (category: string): string => DETAIL_GRAPHIC[category] ?? DETAIL_GRAPHIC['공모전']!;

/** 화면 머리 그래픽 한 크기(px) — 상세·준비·후기가 같은 값(브리프 2: 아이콘 24~40). 웹 10회차 r1: 준비 A만 작아 보였다 */
export const HERO_PX = 40;
