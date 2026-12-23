import { describe, it, expect } from 'vitest';
import { countBridgeIntents } from '../src/application/visitCount.ts';

describe('옛 문 클릭 집계', () => {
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
