import { describe, it, expect } from 'vitest';
import {
  parseOperatorRegistry,
  matchOperatorCode,
  hasTestMark,
  classifyTraffic,
} from '../src/domain/traffic.ts';
import {
  countLandings,
  countProVisits,
  countSubSteps,
  countAppCardClicks,
  countPortfolioSteps,
} from '../src/application/visitCount.ts';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1';
const GBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

describe('§57 AC-57-1 운영자 IP 코드 이름 레지스트리 파싱', () => {
  it('operatorIps·selfIps·환경변수(code=ip 및 ip)를 통합하고 중복 IP를 제거한다', () => {
    const reg = parseOperatorRegistry({
      operatorIps: [
        { code: 'op-home-now', ip: '198.51.100.10' },
        { code: 'op-home-prev', ip: '198.51.100.104' },
      ],
      selfIps: ['198.51.100.10', '203.0.113.5'],
      env: 'op-mobile=203.0.113.9, 203.0.113.5 , 192.0.2.7',
    });
    expect(reg).toEqual([
      { code: 'op-home-now', ip: '198.51.100.10' },
      { code: 'op-home-prev', ip: '198.51.100.104' },
      { code: 'op-1', ip: '203.0.113.5' },
      { code: 'op-mobile', ip: '203.0.113.9' },
      { code: 'op-2', ip: '192.0.2.7' },
    ]);
  });
});

describe('§57 AC-57-2 단일 IP 및 IPv4 CIDR 매칭', () => {
  const reg = parseOperatorRegistry({
    operatorIps: [
      { code: 'op-home', ip: '198.51.100.10' },
      { code: 'op-office', ip: '203.0.113.0/24' },
    ],
  });
  it('일치하면 코드 이름, 불일치하면 null', () => {
    expect(matchOperatorCode('198.51.100.10', reg)).toBe('op-home');
    expect(matchOperatorCode('203.0.113.77', reg)).toBe('op-office');
    expect(matchOperatorCode('203.0.114.1', reg)).toBeNull();
    expect(matchOperatorCode('198.51.100.11', reg)).toBeNull();
  });
});

describe('§57 AC-57-3 시험 표식 판별(쿼리·Referer·쿠키·헤더)', () => {
  it('gk_test=1/true 쿼리·Referer·쿠키·X-Gk-Test 헤더를 잡는다', () => {
    expect(hasTestMark({ uri: '/start/?gk_test=1' })).toBe(true);
    expect(hasTestMark({ uri: '/g/abc/?a=1&gk_test=true#top' })).toBe(true);
    expect(hasTestMark({ referer: 'https://gonggo.oaksoo.com/?gk_test=1' })).toBe(true);
    expect(hasTestMark({ cookie: 'sid=abc; gk_test=1; theme=dark' })).toBe(true);
    expect(hasTestMark({ header: '1' })).toBe(true);
    expect(hasTestMark({ header: 'true' })).toBe(true);
  });
  it('부분 문자열·오염 값은 false', () => {
    expect(hasTestMark({ uri: '/g/abc/?my_gk_test=1' })).toBe(false);
    expect(hasTestMark({ uri: '/g/abc/?gk_test=10' })).toBe(false);
    expect(hasTestMark({ cookie: 'my_gk_test=1; gk_test=0' })).toBe(false);
    expect(hasTestMark({ header: '0' })).toBe(false);
    expect(hasTestMark({})).toBe(false);
  });
  it('분류 우선순위는 bot > operator > test > customer', () => {
    const reg = [{ code: 'op-home', ip: '198.51.100.10' }];
    expect(classifyTraffic({ ua: GBOT, ip: '198.51.100.10', testMarked: true, operators: reg })).toEqual({ kind: 'bot', operatorCode: null });
    expect(classifyTraffic({ ua: CHROME, ip: '198.51.100.10', testMarked: true, operators: reg })).toEqual({ kind: 'operator', operatorCode: 'op-home' });
    expect(classifyTraffic({ ua: CHROME, ip: '1.1.1.1', testMarked: true, operators: reg })).toEqual({ kind: 'test', operatorCode: null });
    expect(classifyTraffic({ ua: CHROME, ip: '1.1.1.1', testMarked: false, operators: reg })).toEqual({ kind: 'customer', operatorCode: null });
  });
});

const edgeRow = (o: {
  ts: number; ip: string; uri: string; ua: string;
  al?: string; sf?: string; ref?: string; cookie?: string; gkHeader?: string; status?: number;
}) => JSON.stringify({
  ts: o.ts,
  status: o.status ?? 200,
  request: {
    client_ip: o.ip,
    method: 'GET',
    host: 'gonggo.oaksoo.com',
    uri: o.uri,
    headers: {
      'User-Agent': [o.ua],
      'Accept-Language': [o.al ?? 'ko-KR,ko;q=0.9'],
      'Sec-Fetch-Mode': [o.sf ?? 'navigate'],
      ...(o.ref ? { Referer: [o.ref] } : {}),
      ...(o.cookie ? { Cookie: [o.cookie] } : {}),
      ...(o.gkHeader ? { 'X-Gk-Test': [o.gkHeader] } : {}),
    },
  },
});

describe('§57 AC-57-4 countLandings 운영자 코드 및 시험 세션 전파 제외', () => {
  const T = 1796691600; // 2026-12-08 KST
  const lines = [
    // 고객 1명
    edgeRow({ ts: T, ip: '1.1.1.1', uri: '/g/a/', ua: CHROME, ref: 'https://search.naver.com/' }),
    // 운영자 1명 (코드 op-home)
    edgeRow({ ts: T + 10, ip: '198.51.100.10', uri: '/', ua: CHROME }),
    edgeRow({ ts: T + 20, ip: '198.51.100.10', uri: '/start/', ua: CHROME, ref: 'https://gonggo.oaksoo.com/' }),
    // 시험 세션 1 (같은 날 일반 페이지뷰 먼저 → 뒤에서 gk_test=1 쿼리 → 앞 줄까지 전부 제외)
    edgeRow({ ts: T + 30, ip: '2.2.2.2', uri: '/', ua: CHROME }),
    edgeRow({ ts: T + 40, ip: '2.2.2.2', uri: '/start/?gk_test=1', ua: CHROME, ref: 'https://gonggo.oaksoo.com/' }),
    // 시험 세션 2 (Cookie에 gk_test=1)
    edgeRow({ ts: T + 50, ip: '3.3.3.3', uri: '/g/b/', ua: IPHONE, cookie: 'gk_test=1' }),
    // 시험 세션 3 (X-Gk-Test: 1 헤더)
    edgeRow({ ts: T + 60, ip: '4.4.4.4', uri: '/g/c/', ua: CHROME, gkHeader: '1' }),
  ].join('\n');

  it('고객 1명만 집계하고 운영자 1명(op-home)·시험 3명을 excluded에 분리한다', () => {
    const r = countLandings(lines, {
      since: '2026-12-08',
      selfIps: [],
      operators: [{ code: 'op-home', ip: '198.51.100.10' }],
      host: 'gonggo.oaksoo.com',
    });
    expect(r.visitors).toBe(1);
    expect(r.pageviews).toBe(1);
    expect(r.bySource).toEqual({ naver: 1 });
    expect(r.excluded).toEqual({
      operator: 1,
      test: 3,
      operatorByCode: { 'op-home': 1 },
    });
  });
});

describe('§57 AC-57-5 intent.log 전 함수(pro·sub·app-card·portfolio) 시험 세션·운영자 제외', () => {
  const row = (t: string, ip: string, path: string, ref: string, ua: string) =>
    `${t} ${ip} "GET ${path} HTTP/1.1" 204 "${ref}" "${ua}"`;

  it('pro·sub·app-card·portfolio 모두 gk_test=1 세션과 operators 코드 IP를 제외한다', () => {
    const O = 'https://gonggo.oaksoo.com';
    const log = [
      // pro: 고객 1, 운영자 1, gk_test 1
      row('2026-12-08T01:00:00+00:00', '1.1.1.1', '/intent/pro/view/H1', `${O}/pro/`, CHROME),
      row('2026-12-08T01:01:00+00:00', '198.51.100.10', '/intent/pro/view/H1', `${O}/pro/`, CHROME),
      row('2026-12-08T01:02:00+00:00', '2.2.2.2', '/intent/pro/view/H1', `${O}/pro/?gk_test=1`, CHROME),
      row('2026-12-08T01:03:00+00:00', '2.2.2.2', '/intent/pro/price/H1', `${O}/pro/`, CHROME),
      // sub: 고객 1, gk_test 1
      row('2026-12-08T01:04:00+00:00', '1.1.1.1', '/intent/sub/click', `${O}/`, CHROME),
      row('2026-12-08T01:05:00+00:00', '2.2.2.2', '/intent/sub/click', `${O}/?gk_test=1`, CHROME),
      // app-card: 고객 1, 운영자 1
      row('2026-12-08T01:06:00+00:00', '1.1.1.1', '/intent/app-card', `${O}/g/a/`, IPHONE),
      row('2026-12-08T01:07:00+00:00', '198.51.100.10', '/intent/app-card', `${O}/g/a/`, IPHONE),
      // portfolio: 고객 1, gk_test 1
      row('2026-12-08T01:08:00+00:00', '1.1.1.1', '/intent/portfolio/school/entry', `${O}/p/`, IPHONE),
      row('2026-12-08T01:09:00+00:00', '3.3.3.3', '/intent/portfolio/school/entry', `${O}/p/?gk_test=1`, IPHONE),
    ].join('\n');

    const opts = { since: '2026-12-08', selfIps: [], operators: [{ code: 'op-home', ip: '198.51.100.10' }] };
    expect(countProVisits(log, opts).view).toBe(1);
    expect(countProVisits(log, opts).price).toBe(0);
    expect(countSubSteps(log, opts)).toEqual({ click: 1, request: 0 });
    expect(countAppCardClicks(log, opts)).toBe(1);
    expect(countPortfolioSteps(log, opts).school).toEqual({ entry: 1 });
  });
});
