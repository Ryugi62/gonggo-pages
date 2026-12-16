// SPEC §61 — 카드 노출(action=card_view)은 「문 클릭」이 아니다. 12/16 회차 03 X1 실측에서 노출 7이 문 클릭 7로 잡힘(cta_click 0·qr_open 0).
import { describe, it, expect } from 'vitest';
import { countAppCardClicks, countAppCardBySurface, countBridgeIntents } from '../src/application/visitCount.ts';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1';
const O = 'https://gonggo.oaksoo.com';
const row = (t: string, ip: string, q: string, ref: string) => `${t} ${ip} "GET /intent/app-card${q} HTTP/1.1" 204 "${ref}" "${IPHONE}"`;
const opts = { since: '2026-12-10', selfIps: [] as string[] };

describe('문 클릭 = cta_click·qr_open만(노출 card_view 제외)', () => {
  const log = [
    row('2026-12-12T01:00:00+00:00', '1.1.1.1', '?action=card_view&page=detail&src=naver', `${O}/g/a/`),
    row('2026-12-12T01:00:00+00:00', '2.2.2.2', '?action=card_view&page=detail&src=naver', `${O}/g/b/`),
    row('2026-12-12T02:00:00+00:00', '3.3.3.3', '?action=cta_click&page=detail&src=naver', `${O}/g/c/`),
    row('2026-12-12T02:00:00+00:00', '4.4.4.4', '', `${O}/g/d/`), // 옛 ping(행동 없음) = 클릭
  ].join('\n');
  it('합계는 노출을 빼고 2', () => {
    expect(countAppCardClicks(log, opts)).toBe(2);
  });
  it('면별도 노출을 뺀다', () => {
    expect(countAppCardBySurface(log, opts)).toEqual({ detail: 2 });
  });
  it('브리지 집계와 같은 수', () => {
    const b = countBridgeIntents(log, opts);
    expect(b.total).toBe(2);
    expect(b.byChannel.naver).toEqual({ view: 2, click: 1 });
  });
});
