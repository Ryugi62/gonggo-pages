// SPEC §61 — 브라우저 쪽 유입원 기억(조립부). 처음 착지의 referrer를 세션에 한 번 적고, 사이트 안 이동에선 그 값을 쓴다.
import { classifyReferrer, type BridgeChannel } from '../domain/visitor.ts';
import { buildBridgeIntentPath, bridgeAppQuery, withBridgeSrc, type BridgeAction, type BridgePage } from '../domain/bridge.ts';
import { detectBridgeDevice } from '../domain/bridge.ts';

const KEY = 'gk_ch';
const VALID = new Set<string>(['naver', 'google', 'chatgpt', 'direct', 'blog', 'other']);

export function currentChannel(): BridgeChannel {
  let stored: string | null = null;
  try { stored = sessionStorage.getItem(KEY); } catch { /* 저장소 막힘 */ }
  if (stored && VALID.has(stored)) return stored as BridgeChannel;
  const c = classifyReferrer(document.referrer, location.hostname) ?? 'direct';
  try { sessionStorage.setItem(KEY, c); } catch { /* 저장소 막힘 — 이 페이지에서만 */ }
  return c;
}

export const isTestSession = (): boolean =>
  /[?&]gk_test=(?:1|true)(?:&|$)/i.test(location.search) || /(?:^|;\s*)gk_test=(?:1|true)(?:;|$)/i.test(document.cookie);

/** 마감 카드가 있는 쪽은 page=closed, 그 밖은 경로로 가른다 */
export function currentPage(): BridgePage {
  if (document.querySelector('[data-bridge-closed]')) return 'closed';
  const lp = location.pathname;
  return lp === '/' ? 'home' : /^\/pro\/?$/.test(lp) ? 'pro' : /^\/g\/[^/]+\/read\/?$/.test(lp) ? 'read' : /^\/g\/[^/]+\/?$/.test(lp) ? 'detail' : 'other';
}

export function sendBridgeBeacon(action: BridgeAction, page: BridgePage, slug?: string): void {
  const path = buildBridgeIntentPath({ action, device: detectBridgeDevice(navigator.userAgent), page, slug, src: currentChannel(), test: isTestSession() });
  try {
    if (typeof (window as any).va === 'function') (window as any).va('pageview', { route: '/intent/app-card', path });
    else void fetch(path, { method: 'GET', keepalive: true, credentials: 'omit' });
  } catch { /* 계측 실패가 이동을 막지 않는다 */ }
}

export const linkWithSrc = (url: string, page: BridgePage): string => withBridgeSrc(url, page, currentChannel());
export { bridgeAppQuery };
