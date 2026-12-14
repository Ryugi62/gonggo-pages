// SPEC §58 — 브리지 목적지 단일 설정 어댑터 (12/27 피벗 시 BRIDGE_TARGET_MODE 1줄 교체로 웹 결제 전환)
import { resolveBridgeDestination, type BridgeDestination, type BridgeTargetMode } from '../../domain/bridge.ts';
import { appDoor, APP_HOME_SCHEME_LINK } from '../../domain/tossLink.ts';
import { appDoorOfSlug } from './appSlugs.ts';

export const BRIDGE_TARGET_MODE: BridgeTargetMode = 'toss_app';
export const BRIDGE_WEB_CHECKOUT_BASE = '/checkout/';

export function bridgeDestinationFor(slug?: string): BridgeDestination {
  const door = slug ? appDoorOfSlug(slug) : appDoor();
  const webCheckoutUrl = slug
    ? `${BRIDGE_WEB_CHECKOUT_BASE}?g=${encodeURIComponent(slug)}`
    : BRIDGE_WEB_CHECKOUT_BASE;
  return resolveBridgeDestination({
    mode: BRIDGE_TARGET_MODE,
    slug,
    tossUrl: door.href,
    webCheckoutUrl,
  });
}

/** SPEC §61 — 마감 상세 카드의 목적지: 앱 첫 화면(비슷한 대회 목록). 12/27 웹 결제 피벗과 무관하게 앱 문이다. */
export function closedBridgeDestination(): BridgeDestination {
  return resolveBridgeDestination({ mode: 'toss_app', tossUrl: APP_HOME_SCHEME_LINK });
}
