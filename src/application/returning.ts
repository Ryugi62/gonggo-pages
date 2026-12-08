// 돌아온 사용자 지름길(12/08 세 문 차이 0 — 어플 9회차 r1 공통 결정): 답이 이 기기에 있으면 첫 화면 주 버튼(core home.returnCta)이 질문 없이 바로 맞는 대회로.
// 첫 화면 누를 것 ≤3이라 「답 고치기」(core picks.redo)는 첫 화면이 아니라 맞는 대회 화면 제목 아래 텍스트 버튼 → 질문 1부터. 답이 없으면 지금 그대로(null).
// DOM·저장소를 모른다 — 저장 글자(JSON)만 받는다.
import { parseAnswers, EMPTY_STATE, SCREEN_COPY } from '@gonggokok/core';

export const RETURN_CTA: string = SCREEN_COPY.home.returnCta ?? '';
export const RETURN_FIX_LINK: string = SCREEN_COPY.picks.redo ?? '';
export const RETURN_PICKS_HREF = '/start/picks/';
export const RETURN_FIX_HREF = '/start/?q=1';

/** 돌아온 사용자 첫 화면 보조 문장 — core home.returnSub(답이 없으면 home.sub 그대로) */
export const RETURN_SUB: string = SCREEN_COPY.home.returnSub ?? '';

export interface ReturningShortcut { cta: string; href: string }

/** 저장된 답(gk_intake 글자)이 온전한가 */
export function hasAnswers(raw: string | null): boolean {
  if (!raw) return false;
  try { return parseAnswers(JSON.parse(raw)) !== null; } catch { return false; }
}

export function returningShortcut(raw: string | null): ReturningShortcut | null {
  return hasAnswers(raw) ? { cta: RETURN_CTA, href: RETURN_PICKS_HREF } : null;
}

export function returnSubFor(raw: string | null): string | null {
  return hasAnswers(raw) ? RETURN_SUB : null;
}

/** 내 정보 주 버튼(화면마다 하나) — 답이 있으면 바로 맞는 대회, 없으면 질문으로 */
export function meCtaFor(raw: string | null): { label: string; href: string } {
  return hasAnswers(raw) ? { label: RETURN_CTA, href: RETURN_PICKS_HREF } : { label: EMPTY_STATE.cta, href: '/start/' };
}
