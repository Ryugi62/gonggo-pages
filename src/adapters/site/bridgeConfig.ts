// SPEC §58 — 브리지 목적지 단일 설정 어댑터 (12/27 피벗 시 BRIDGE_TARGET_MODE 1줄 교체로 웹 결제 전환)
import { resolveBridgeDestination, type BridgeDestination, type BridgeTargetMode } from '../../domain/bridge.ts';
import { appDoor } from '../../domain/tossLink.ts';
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
