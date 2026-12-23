import { describe, it, expect } from 'vitest';
import { classifyReferrer } from '../src/domain/visitor.ts';
import { countBridgeIntents, bridgeFunnelLine } from '../src/application/visitCount.ts';

// SPEC §61 AC-61-1~4 — 유입원 분류·링크 쿼리·마감 카드 문구·유입원별 집계
describe('§61 classifyReferrer — 유입원 6종', () => {
  const H = 'gonggo.oaksoo.com';
  it('referrer → naver·google·chatgpt·direct·blog·other', () => {
    expect(classifyReferrer('https://m.search.naver.com/search.naver?query=x', H)).toBe('naver');
    expect(classifyReferrer('https://search.naver.com/', H)).toBe('naver');
    expect(classifyReferrer('https://www.google.com/', H)).toBe('google');
    expect(classifyReferrer('https://www.google.co.kr/', H)).toBe('google');
    expect(classifyReferrer('https://chatgpt.com/', H)).toBe('chatgpt');
    expect(classifyReferrer('https://chat.openai.com/', H)).toBe('chatgpt');
    expect(classifyReferrer('https://foo.tistory.com/12', H)).toBe('blog');
    expect(classifyReferrer('https://blog.naver.com/abc', H)).toBe('blog');
    expect(classifyReferrer('https://velog.io/@a', H)).toBe('blog');
    expect(classifyReferrer('https://www.daum.net/', H)).toBe('other');
    expect(classifyReferrer('https://t.co/x', H)).toBe('other');
    expect(classifyReferrer('', H)).toBe('direct');
    expect(classifyReferrer(undefined, H)).toBe('direct');
    expect(classifyReferrer('not a url', H)).toBe('other');
  });
  it('같은 사이트 안 이동은 null(착지 유입원을 덮지 않는다)', () => {
    expect(classifyReferrer('https://gonggo.oaksoo.com/g/x/', H)).toBeNull();
  });
});

describe('§61 AC-61-4 유입원별 착지 → 노출 → 클릭', () => {
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const l = (t: string, ip: string, qs: string, ref = 'https://gonggo.oaksoo.com/g/s1/') => `${t} ${ip} "GET /intent/app-card?${qs} HTTP/1.1" 204 "${ref}" "${IPHONE}"`;
  const log = [
    l('2026-12-15T10:00:00+09:00', '1.1.1.1', 'action=card_view&device=mobile&page=closed&slug=s1&src=naver'),
    l('2026-12-15T10:00:01+09:00', '1.1.1.1', 'action=cta_click&device=mobile&page=closed&slug=s1&src=naver'),
    l('2026-12-15T10:01:00+09:00', '2.2.2.2', 'action=card_view&device=mobile&page=closed&slug=s2&src=naver'),
    l('2026-12-15T10:02:00+09:00', '3.3.3.3', 'action=card_view&device=mobile&page=closed&slug=s2&src=google'),
    l('2026-12-15T10:03:00+09:00', '4.4.4.4', 'action=cta_click&device=mobile&page=home'), // src 없음 = direct
    l('2026-12-15T10:04:00+09:00', '5.5.5.5', 'action=card_view&device=mobile&page=closed&slug=s2&src=naver&gk_test=1'),
    l('2026-12-15T10:05:00+09:00', '203.0.113.10', 'action=card_view&device=mobile&page=closed&slug=s2&src=naver'),
  ].join('\n');
  const o = { since: '2026-12-15', selfIps: [], operators: [{ code: 'op', ip: '203.0.113.10' }] };
  it('countBridgeIntents.byChannel — 노출·클릭, 운영자·시험 제외', () => {
    const s = countBridgeIntents(log, o);
    expect(s.byChannel.naver).toEqual({ view: 2, click: 1 });
    expect(s.byChannel.google).toEqual({ view: 1, click: 0 });
    expect(s.byChannel.direct).toEqual({ view: 0, click: 1 });
    expect(s.total).toBe(2); // card_view는 클릭 합계에 넣지 않는다
    expect(s.byAction).toEqual({ cta_click: 2, qr_open: 0 });
  });
  it('한 줄 출력 — 착지 n · 노출 n · 클릭 n', () => {
    const s = countBridgeIntents(log, o);
    const line = bridgeFunnelLine({ naver: 10, google: 4, direct: 3 }, s.byChannel);
    expect(line).toBe('유입원별: naver 착지 10 · 노출 2 · 클릭 1 | google 착지 4 · 노출 1 · 클릭 0 | direct 착지 3 · 노출 0 · 클릭 1');
  });
  it('데이터가 없으면 없음', () => {
    expect(bridgeFunnelLine({}, {})).toBe('유입원별: 없음');
  });
});
