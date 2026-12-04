import type { PriceArm } from '../domain/pricing.ts';

// 퍼널 사건 → 계측 경로(가상 페이지뷰). 입력값은 경로에 넣지 않는다.
export type FunnelEvent = 'VIEW' | 'PRICE' | 'REQUEST';

export function funnelPath(event: FunnelEvent, arm: PriceArm): string {
  return `/intent/pro/${event.toLowerCase()}/${arm}`;
}

// 판독 요청 입구(SPEC §21) — 입구 펼침 · 저장 완료. 입력값은 경로에 넣지 않는다.
export type ReadFunnelEvent = 'CLICK' | 'REQUEST';

export function readFunnelPath(event: ReadFunnelEvent): string {
  return `/intent/read/${event.toLowerCase()}`;
}

// 마감 임박 메일 구독 입구(SPEC §25) — 폼 펼침 · 저장 완료. 입력값은 경로에 넣지 않는다.
export type SubFunnelEvent = 'CLICK' | 'REQUEST';

export function subFunnelPath(event: SubFunnelEvent): string {
  return `/intent/sub/${event.toLowerCase()}`;
}

// 구독 메인 v4(SPEC §54) — 웹 입구 잠김 화면 보기 · 「토스 앱에서 구독하기」 누름. 메일 구독(/intent/sub/)과 겹치지 않게 /intent/plan/.
export type PlanFunnelEvent = 'LOCK' | 'DOOR';

export function planFunnelPath(event: PlanFunnelEvent): string {
  return `/intent/plan/${event.toLowerCase()}`;
}
