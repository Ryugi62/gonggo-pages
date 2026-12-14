import { describe, it, expect } from 'vitest';
import { classifyReferrer } from '../src/domain/visitor.ts';
import { bridgeAppQuery, withBridgeSrc, buildClosedBridge, buildBridgeIntentPath } from '../src/domain/bridge.ts';
import { countBridgeIntents, bridgeFunnelLine } from '../src/application/visitCount.ts';
import { APP_HOME_LINK, prepFrameLink } from '../src/domain/tossLink.ts';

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

describe('§61 링크 쿼리 — src=web_<page>&ch=<유입원>', () => {
  it('bridgeAppQuery', () => {
    expect(bridgeAppQuery('closed', 'naver')).toBe('src=web_closed&ch=naver');
    expect(bridgeAppQuery('detail', 'direct')).toBe('src=web_detail&ch=direct');
  });
  it('onelink 링크는 앱으로 넘기는 스킴(af_dp·deep_link_value) 안에 쿼리를 싣는다', () => {
    const base = prepFrameLink('s1', new Set(['s1']));
    expect(base).toContain('toss.onelink.me');
    const u = new URL(withBridgeSrc(base, 'detail', 'naver'));
    expect(u.searchParams.get('deep_link_value')).toBe('intoss://gonggokok/prep-frame.html?slug=s1&src=web_detail&ch=naver');
    expect(u.searchParams.get('af_dp')).toBe(u.searchParams.get('deep_link_value'));
  });
  it('상세 스킴(쿼리 없음)은 ? 로 잇는다', () => {
    const base = prepFrameLink('s1', new Set(), {}, new Set(['s1']));
    const u = new URL(withBridgeSrc(base, 'detail', 'google'));
    expect(u.searchParams.get('deep_link_value')).toBe('intoss://gonggokok/p/s1.html?src=web_detail&ch=google');
  });
  it('공식 단축 링크(minion.toss.im)는 쿼리가 앱까지 간다는 근거가 없어 그대로 둔다', () => {
    expect(withBridgeSrc(APP_HOME_LINK, 'home', 'naver')).toBe(APP_HOME_LINK);
  });
  it('두 번 불러도 한 번만 붙는다', () => {
    const base = prepFrameLink('s1', new Set(['s1']));
    const once = withBridgeSrc(base, 'detail', 'naver');
    expect(withBridgeSrc(once, 'detail', 'naver')).toBe(once);
  });
});

describe('§61 비콘 경로', () => {
  it('card_view·closed·src', () => {
    const p = buildBridgeIntentPath({ action: 'card_view', device: 'mobile', page: 'closed', slug: 's1', src: 'naver' });
    const q = new URL(p, 'http://x').searchParams;
    expect(q.get('action')).toBe('card_view');
    expect(q.get('page')).toBe('closed');
    expect(q.get('src')).toBe('naver');
  });
});

describe('§61 마감 카드 문구 — 지킬 수 있는 약속만', () => {
  it('열린 공고 수는 빌드 값, 가격·무료 없음, 해요체', () => {
    const c = buildClosedBridge({ openCount: 12, categoryName: '공모전' });
    expect(c.headline).toBe('조건에 맞는 공모전만 골라 보기'); // 토스로 갈 이유(조건 추천)를 말한다 — 12/15 검수 r1~r3
    expect(c.headline).not.toContain('비슷한 대회');
    // 막힘(r1·r2·r3): 마감 화면 QR 모달이 열린 공고용 「이 공고 AI 초안 1회 무료」를 약속 — 마감용 문구를 따로
    expect(c.qrTitle).toBe('조건에 맞는 공모전만 골라 보기'); // 4차 r2: 줄 약속과 같은 말
    expect(c.qrDesc).not.toMatch(/\d/); // 7차 r2·r3: 숫자는 하단 버튼에만 — 앱 문은 「조건으로 골라 줌」만
    expect(c.qrTitle + c.qrDesc).not.toMatch(/초안|무료|이 공고/);
    expect(c.line).not.toMatch(/\d/);
    expect(c.line).not.toContain('공모전'); // 9차 r2: 제목과 같은 낱말 반복 없음
    expect(c.cta).toBe('토스에서 열기');
    expect(JSON.stringify(c)).not.toMatch(/무료|원|\d,\d{3}/);
  });
  it('열린 공고가 0이면 수를 약속하지 않는다', () => {
    const c = buildClosedBridge({ openCount: 0, categoryName: '장학' });
    expect(c.line).not.toMatch(/\d/);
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
