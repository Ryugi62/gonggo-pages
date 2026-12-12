import { describe, it, expect } from 'vitest';
import {
  detectBridgeDevice,
  resolveBridgeDestination,
  buildBridgePreview,
  buildBridgeIntentPath,
} from '../src/domain/bridge.ts';
import { BRIDGE_TARGET_MODE, bridgeDestinationFor } from '../src/adapters/site/bridgeConfig.ts';
import { countBridgeIntents } from '../src/application/visitCount.ts';
import { readCardOf } from '../src/adapters/site/readCards.ts';

describe('SPEC §58 도메인 — 디바이스 판별 및 목적지 어댑터', () => {
  it('모바일/PC UA 분기', () => {
    expect(detectBridgeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15')).toBe('mobile');
    expect(detectBridgeDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36')).toBe('mobile');
    expect(detectBridgeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0')).toBe('pc');
    expect(detectBridgeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')).toBe('pc');
  });

  it('AC-58-3/4/5: toss_app 기본 모드와 web_checkout 피벗 모드 전환', () => {
    const toss = resolveBridgeDestination({
      mode: 'toss_app',
      slug: 'sample-contest',
      tossUrl: 'https://minion.toss.im/L5iKJAEk',
      webCheckoutUrl: '/checkout/?g=sample-contest',
    });
    expect(toss.mode).toBe('toss_app');
    expect(toss.mobileUrl).toBe('https://minion.toss.im/L5iKJAEk');
    expect(toss.pcQrUrl).toBe('https://minion.toss.im/L5iKJAEk');
    expect(toss.ctaLabelMobile).toBe('토스에서 전체 초안 무료 1회 받기');
    expect(toss.qrDesc).toContain('폰 카메라로 찍으면 토스 앱에서 이 공고 AI 초안 1회 무료 생성');
    expect(toss.qrCloseLabel).toBe('닫기');

    const pivot = resolveBridgeDestination({
      mode: 'web_checkout',
      slug: 'sample-contest',
      tossUrl: 'https://minion.toss.im/L5iKJAEk',
      webCheckoutUrl: '/checkout/?g=sample-contest',
    });
    expect(pivot.mode).toBe('web_checkout');
    expect(pivot.mobileUrl).toBe('/checkout/?g=sample-contest');
    expect(pivot.pcQrUrl).toBe('/checkout/?g=sample-contest');
  });

  it('어댑터 기본 설정은 toss_app이며 유효한 URL을 반환한다', () => {
    expect(BRIDGE_TARGET_MODE).toBe('toss_app');
    const d = bridgeDestinationFor('non-existent-slug-xyz');
    expect(d.mobileUrl).toBe('https://minion.toss.im/L5iKJAEk');
    expect(d.pcQrUrl).toBe('https://minion.toss.im/L5iKJAEk');
  });
});

describe('SPEC §58 도메인 — 미끼 카드 미리보기(가격 숫자 0)', () => {
  it('AC-58-1: 평가/준비 포인트 2~3줄 + AI 초안 미리보기(공개 1 + 잠금 2), 가격 숫자 0', () => {
    const preview = buildBridgePreview({
      category: '공모전',
      name: '2026 공공데이터 활용 아이디어 공모전',
      aiUse: 'ALLOWED',
      readCard: readCardOf('공모전'),
    });
    expect(preview.headline).toBe('이 공고, 뭐부터 써야 붙을까?');
    expect(preview.points.length).toBeGreaterThanOrEqual(2);
    expect(preview.points.length).toBeLessThanOrEqual(3);
    expect(preview.unlockedOutline.length).toBeGreaterThan(5);
    expect(preview.lockedOutlines.length).toBe(2);

    const allText = [
      preview.headline,
      ...preview.points,
      preview.draftHeading,
      preview.unlockedOutline,
      ...preview.lockedOutlines,
      preview.lockHint,
    ].join(' ');
    expect(allText).not.toMatch(/4,?895|9,?900|19,?900|49,?000|\d+원|커피/);
  });

  it('장학 등 readCard가 없는 분류에도 안전한 기본 포인트를 제공한다', () => {
    const preview = buildBridgePreview({
      category: '장학',
      name: '2026 청년 장학금',
      aiUse: 'UNSTATED',
      readCard: null,
    });
    expect(preview.points.length).toBeGreaterThanOrEqual(2);
    expect(preview.unlockedOutline).toBeTruthy();
    expect(preview.lockedOutlines.length).toBe(2);
  });
});

describe('SPEC §58 계측 경로 및 visitCount 집계(§57 제외 규칙 일관 적용)', () => {
  it('buildBridgeIntentPath가 device·page·action·slug·gk_test를 인코딩한다', () => {
    expect(buildBridgeIntentPath({ action: 'cta_click', device: 'mobile', page: 'detail', slug: 'abc-1' }))
      .toBe('/intent/app-card?action=cta_click&device=mobile&page=detail&slug=abc-1');
    expect(buildBridgeIntentPath({ action: 'qr_open', device: 'pc', page: 'detail', slug: 'abc-1', test: true }))
      .toBe('/intent/app-card?action=qr_open&device=pc&page=detail&slug=abc-1&gk_test=1');
    expect(buildBridgeIntentPath({ action: 'cta_click', device: 'pc', page: 'home' }))
      .toBe('/intent/app-card?action=cta_click&device=pc&page=home');
  });

  it('AC-58-6: 운영자 IP·gk_test·봇 제외 후 device·page·action별로 집계한다', () => {
    const mobileUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
    const pcUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0';
    const log = [
      // 고객 1: 모바일 상세 CTA 클릭
      `2026-12-12T10:00:00+09:00 1.2.3.4 "GET /intent/app-card?action=cta_click&device=mobile&page=detail&slug=s1 HTTP/1.1" 204 "https://gonggo.oaksoo.com/g/s1/" "${mobileUa}"`,
      // 고객 2: PC 상세 QR 열림
      `2026-12-12T10:05:00+09:00 5.6.7.8 "GET /intent/app-card?action=qr_open&device=pc&page=detail&slug=s1 HTTP/1.1" 204 "https://gonggo.oaksoo.com/g/s1/" "${pcUa}"`,
      // 고객 3: 홈 모바일 클릭(레거시 쿼리 없는 요청도 UA·Referer로 보강)
      `2026-12-12T10:10:00+09:00 9.10.11.12 "GET /intent/app-card HTTP/1.1" 204 "https://gonggo.oaksoo.com/" "${mobileUa}"`,
      // 제외 1: 운영자 IP
      `2026-12-12T10:15:00+09:00 203.0.113.10 "GET /intent/app-card?action=qr_open&device=pc&page=detail&slug=s1 HTTP/1.1" 204 "https://gonggo.oaksoo.com/g/s1/" "${pcUa}"`,
      // 제외 2: gk_test=1 표식
      `2026-12-12T10:20:00+09:00 13.14.15.16 "GET /intent/app-card?action=qr_open&device=pc&page=detail&slug=s1&gk_test=1 HTTP/1.1" 204 "https://gonggo.oaksoo.com/g/s1/?gk_test=1" "${pcUa}"`,
      // 제외 3: 같은 사람·날의 일반 요청도 gk_test 세션으로 전량 제외
      `2026-12-12T10:21:00+09:00 13.14.15.16 "GET /intent/app-card?action=cta_click&device=pc&page=detail&slug=s1 HTTP/1.1" 204 "https://gonggo.oaksoo.com/g/s1/" "${pcUa}"`,
    ].join('\n');

    const stats = countBridgeIntents(log, {
      since: '2026-12-12',
      selfIps: [],
      operators: [{ code: 'op-home', ip: '203.0.113.10' }],
    });

    expect(stats.total).toBe(3);
    expect(stats.byDevice).toEqual({ mobile: 2, pc: 1 });
    expect(stats.byPage).toEqual({ detail: 2, home: 1 });
    expect(stats.byAction).toEqual({ cta_click: 2, qr_open: 1 });
    expect(stats.excluded).toEqual({ operator: 1, test: 1 });
  });
});
