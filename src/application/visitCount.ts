// 사람 방문 집계(SPEC §15 Q5 · §57) — 순수 함수. 로그 원문(텍스트) → 숫자. 읽기(SSH)는 scripts/visits.ts.
import { isHumanUserAgent, SCANNER_PATH } from '../domain/visitor.ts';
import {
  TEST_QUERY_RE,
  hasTestMark,
  matchOperatorCode,
  parseOperatorRegistry,
  type OperatorEntry,
} from '../domain/traffic.ts';

export interface CountOptions {
  since: string;
  selfIps: string[];
  operators?: OperatorEntry[];
  host?: string;
  origin?: string;
}

export const TEST_MARK = TEST_QUERY_RE;

export const kstDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d);
const firstIp = (xff: string) => xff.split(',')[0].trim();
const operatorsOf = (o: CountOptions): OperatorEntry[] =>
  parseOperatorRegistry({ operatorIps: o.operators, selfIps: o.selfIps });

const headerValue = (h: Record<string, string[] | undefined>, name: string): string => {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(h)) {
    if (k.toLowerCase() === target && Array.isArray(v) && v.length > 0) return v.join('; ');
  }
  return '';
};

// nginx intent 형식: $time_iso8601 $http_x_forwarded_for "$request" $status "$http_referer" "$http_user_agent"
const INTENT = /^(\S+) (.+?) "GET (\/intent\/pro\/(view|price|request)\/(H1|H2)) HTTP\/[\d.]+" (\d{3}) "([^"]*)" "([^"]*)"$/;

export interface ProVisits { view: number; price: number; request: number; byArm: { H1: number; H2: number }; byDay: Record<string, number>; byFrom: Record<string, number> }

/** 입구 출처(SPEC §16 E4) — 비콘 Referer `…/pro/?from=x`의 x, 없으면 none */
function fromOf(ref: string): string {
  const v = /[?&]from=([^&#]*)/.exec(ref)?.[1] ?? '';
  return /^[a-z]{1,12}$/.test(v) ? v : v ? 'other' : 'none';
}

/** /pro 사람 방문 — 페이지가 쏜 비콘(Referer = 정식 주소 /pro/)만, 같은 (IP, UA, KST 날짜)는 1명 */
export function countProVisits(text: string, o: CountOptions): ProVisits {
  const origin = (o.origin ?? 'https://gonggo.oaksoo.com').replace(/\/$/, '');
  const ops = operatorsOf(o);
  const rows: Array<{ key: string; step: 'view' | 'price' | 'request'; arm: 'H1' | 'H2'; day: string; ref: string }> = [];
  const tested = new Set<string>();
  for (const line of text.split('\n')) {
    const m = INTENT.exec(line.trim());
    if (!m) continue;
    const [, t, xff, path, step, arm, status, ref, ua] = m;
    const at = new Date(t);
    if (Number.isNaN(at.getTime())) continue;
    const day = kstDay(at);
    const ip = firstIp(xff);
    if (status !== '204' || day < o.since || matchOperatorCode(ip, ops) !== null || !isHumanUserAgent(ua)) continue;
    if (!ref.startsWith(`${origin}/pro/`)) continue;
    const key = `${ip}|${ua}|${day}`;
    if (hasTestMark({ uri: path, referer: ref })) tested.add(key);
    rows.push({ key, step: step as 'view' | 'price' | 'request', arm: arm as 'H1' | 'H2', day, ref });
  }
  const seen = { view: new Set<string>(), price: new Set<string>(), request: new Set<string>() };
  const r: ProVisits = { view: 0, price: 0, request: 0, byArm: { H1: 0, H2: 0 }, byDay: {}, byFrom: {} };
  for (const row of rows) {
    if (tested.has(row.key)) continue;
    const s = seen[row.step];
    if (s.has(row.key)) continue;
    s.add(row.key);
    r[row.step]++;
    if (row.step === 'view') {
      r.byArm[row.arm]++;
      r.byDay[row.day] = (r.byDay[row.day] ?? 0) + 1;
      const f = fromOf(row.ref);
      r.byFrom[f] = (r.byFrom[f] ?? 0) + 1;
    }
  }
  return r;
}

export interface ExcludedLandings {
  operator: number;
  test: number;
  operatorByCode: Record<string, number>;
}

export interface DayLandings {
  visitors: number;
  pageviews: number;
  bySource: Record<string, number>;
  byCampaign: Record<string, number>;
}

export interface Landings {
  visitors: number;
  pageviews: number;
  mobileDetailViews: number;
  bySource: Record<string, number>;
  byDay: Record<string, number>;
  pages: Record<string, number>;
  /** 글마다(utm_campaign) 사람·하루 1. 한 사람이 두 글로 오면 글마다 1 */
  byCampaign: Record<string, number>;
  days: Record<string, DayLandings>;
  excluded: ExcludedLandings;
}

const SOURCES: [string, RegExp][] = [
  ['blog', /^naver_blog$/], // 우리 블로그 글의 utm_source
  ['google', /(^|\.)google\./],
  ['naver', /(^|\.)naver\.(com|net)$/],
  ['daum', /(^|\.)(daum\.net|kakao\.com)$/],
  ['bing', /(^|\.)bing\.com$/],
  ['chatgpt', /(^|\.)(chatgpt\.com|openai\.com)$/],
];
const queryValue = (uri: string, key: string): string | null => new URLSearchParams(uri.split('?')[1] ?? '').get(key) || null;
/** 장부 칸을 깨지 않는 이름만 그대로, 나머지는 other */
function campaignOf(uri: string): string | null {
  const v = queryValue(uri, 'utm_campaign');
  return v === null ? null : /^[\w가-힣.-]{1,60}$/.test(v) ? v : 'other';
}
function sourceOf(uri: string, ref: string, host: string): string | null {
  const from = ref ? (() => { try { return new URL(ref).hostname; } catch { return null; } })() : null;
  if (from !== host && queryValue(uri, 'from') === 'share') return 'share'; // 상세의 공유 단추로 보낸 주소(SPEC §72)
  const candidates = [queryValue(uri, 'utm_source'), from];
  for (const c of candidates) {
    if (!c) continue;
    if (c === host) return null; // 사이트 안 이동 — 착지 아님
    for (const [name, re] of SOURCES) if (re.test(c)) return name;
    return 'other';
  }
  return 'direct';
}

const HTML_PATH = /^\/[^.?]*(?:\.html)?(?:\?.*)?$/;
const MAX_PAGES_PER_DAY = 30;

/** 무료 페이지 사람 착지(엣지 caddy JSON 로그) — 유입원은 그 사람의 첫 외부 착지 기준. 운영자·시험 세션은 excluded에 분리. */
export function countLandings(text: string, o: CountOptions): Landings {
  const host = o.host ?? 'gonggo.oaksoo.com';
  const ops = operatorsOf(o);
  type Row = { ip: string; ua: string; day: string; uri: string; ref: string; ts: number; opCode: string | null };
  const MOBILE = /iPhone|iPad|iPod|Android/;
  const rows: Row[] = [];
  const scanners = new Set<string>();
  const perDay = new Map<string, number>();
  const tested = new Set<string>();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let d: any;
    try { d = JSON.parse(line); } catch { continue; }
    const q = d.request ?? {};
    const h = q.headers ?? {};
    const ip = q.client_ip ?? q.remote_ip ?? '';
    const uri: string = q.uri ?? '';
    if (SCANNER_PATH.test(uri.split('?')[0])) { scanners.add(ip); continue; }
    if (q.host !== host || q.method !== 'GET' || d.status !== 200 || !HTML_PATH.test(uri) || uri.startsWith('/intent/') || uri.startsWith('/api/')) continue;
    const day = kstDay(new Date(d.ts * 1000));
    const ua = h['User-Agent']?.[0] ?? '';
    if (day < o.since || !isHumanUserAgent(ua)) continue;
    // 적격 방문 = 한국어 브라우저(타깃 = 국내 창업자). 10/6~8 실측: en-US 「navigate」 단발 방문은 데이터센터 IP 순회였다
    if (!/(^|,)\s*ko\b/i.test(h['Accept-Language']?.[0] ?? '') || h['Sec-Fetch-Mode']?.[0] !== 'navigate') continue;
    const ref = h['Referer']?.[0] ?? '';
    const cookie = headerValue(h, 'cookie');
    const gkHeader = headerValue(h, 'x-gk-test');
    const opCode = matchOperatorCode(ip, ops);
    const vKey = `${ip}|${ua}|${day}`;
    if (hasTestMark({ uri, referer: ref, cookie, header: gkHeader })) tested.add(vKey);
    if (!opCode) {
      const k = `${ip}|${day}`;
      perDay.set(k, (perDay.get(k) ?? 0) + 1);
    }
    rows.push({ ip, ua, day, uri, ref, ts: d.ts, opCode });
  }
  const r: Landings = {
    visitors: 0,
    pageviews: 0,
    mobileDetailViews: 0,
    bySource: {},
    byDay: {},
    pages: {},
    byCampaign: {},
    days: {},
    excluded: { operator: 0, test: 0, operatorByCode: {} },
  };
  const visitors = new Set<string>();
  const campaignSeen = new Set<string>();
  const excludedOp = new Set<string>();
  const excludedTest = new Set<string>();
  for (const x of rows.sort((a, b) => a.ts - b.ts)) {
    const v = `${x.ip}|${x.ua}|${x.day}`;
    if (x.opCode) {
      if (!excludedOp.has(v)) {
        excludedOp.add(v);
        r.excluded.operator++;
        r.excluded.operatorByCode[x.opCode] = (r.excluded.operatorByCode[x.opCode] ?? 0) + 1;
      }
      continue;
    }
    if (tested.has(v)) {
      if (!excludedTest.has(v)) {
        excludedTest.add(v);
        r.excluded.test++;
      }
      continue;
    }
    if (scanners.has(x.ip) || (perDay.get(`${x.ip}|${x.day}`) ?? 0) > MAX_PAGES_PER_DAY) continue;
    r.pageviews++;
    const day = (r.days[x.day] ??= { visitors: 0, pageviews: 0, bySource: {}, byCampaign: {} });
    day.pageviews++;
    const camp = campaignOf(x.uri);
    if (camp && !campaignSeen.has(`${v}|${camp}`)) {
      campaignSeen.add(`${v}|${camp}`);
      r.byCampaign[camp] = (r.byCampaign[camp] ?? 0) + 1;
      day.byCampaign[camp] = (day.byCampaign[camp] ?? 0) + 1;
    }
    const path = x.uri.split('?')[0];
    r.pages[path] = (r.pages[path] ?? 0) + 1;
    if (MOBILE.test(x.ua) && /^\/g\/[^/]+\/?$/.test(path)) r.mobileDetailViews++; // SPEC §33 AC-129 — 12/09 판정 분모(휴대폰 상세 보기, 읽는 법 제외)
    if (visitors.has(v)) continue;
    const src = sourceOf(x.uri, x.ref, host);
    if (src === null) continue; // 첫 줄이 사이트 안 이동이면 착지로 세지 않는다(앞 페이지가 다른 날)
    visitors.add(v);
    r.bySource[src] = (r.bySource[src] ?? 0) + 1;
    r.byDay[x.day] = (r.byDay[x.day] ?? 0) + 1;
    day.visitors++;
    day.bySource[src] = (day.bySource[src] ?? 0) + 1;
  }
  r.visitors = visitors.size;
  return r;
}

// 마감 임박 메일 구독 단계(SPEC §25 U4) — 폼 펼침(click)·저장 완료(request) 비콘. 같은 (IP, UA, KST 날짜)는 1명.
const SUB_INTENT = /^(\S+) (.+?) "GET (\/intent\/sub\/(click|request)) HTTP\/[\d.]+" (\d{3}) "([^"]*)" "([^"]*)"$/;
export interface SubVisits { click: number; request: number }
export function countSubSteps(text: string, o: CountOptions): SubVisits {
  const ops = operatorsOf(o);
  const rows: Array<{ key: string; step: 'click' | 'request' }> = [];
  const tested = new Set<string>();
  for (const line of text.split('\n')) {
    const m = SUB_INTENT.exec(line.trim());
    if (!m) continue;
    const [, t, xff, path, step, status, ref, ua] = m;
    const at = new Date(t);
    if (Number.isNaN(at.getTime())) continue;
    const day = kstDay(at);
    const ip = firstIp(xff);
    if (status !== '204' || day < o.since || matchOperatorCode(ip, ops) !== null || !isHumanUserAgent(ua)) continue;
    const key = `${ip}|${ua}|${day}`;
    if (hasTestMark({ uri: path, referer: ref })) tested.add(key);
    rows.push({ key, step: step as 'click' | 'request' });
  }
  const seen = { click: new Set<string>(), request: new Set<string>() };
  for (const row of rows) {
    if (tested.has(row.key)) continue;
    seen[row.step].add(row.key);
  }
  return { click: seen.click.size, request: seen.request.size };
}

// 캘린더에 담기(SPEC §72) — 고르는 창의 두 줄 가운데 하나를 누를 때마다 한 줄. 같은 사람이 같은 날 같은 공고를 여러 번 눌러도 1.
const CAL_ADD = /^(\S+) (.+?) "GET (\/intent\/cal\/add\/([^\s"?]+)[^\s"]*) HTTP\/[\d.]+" (\d{3}) "([^"]*)" "([^"]*)"$/;
export function countCalAdds(text: string, o: CountOptions): { people: number; adds: number } {
  const ops = operatorsOf(o), rows: { key: string; slug: string }[] = [], tested = new Set<string>();
  for (const line of text.split('\n')) {
    const m = CAL_ADD.exec(line.trim());
    if (!m) continue;
    const [, t, xff, path, slug, status, ref, ua] = m as unknown as string[];
    const at = new Date(t!);
    if (Number.isNaN(at.getTime())) continue;
    const day = kstDay(at), ip = firstIp(xff!);
    if (status !== '204' || day < o.since || matchOperatorCode(ip, ops) !== null || !isHumanUserAgent(ua!)) continue;
    const key = `${ip}|${ua}|${day}`;
    if (hasTestMark({ uri: path!, referer: ref! })) tested.add(key);
    rows.push({ key, slug: slug! });
  }
  const real = rows.filter((r) => !tested.has(r.key));
  return { people: new Set(real.map((r) => r.key)).size, adds: new Set(real.map((r) => `${r.key}|${r.slug}`)).size };
}

// SPEC §29 AC-104·§33 AC-128·§57 — 문 클릭(/intent/app-card). <a ping>의 POST와 data-intent 비콘의 GET이 같은 클릭에서 둘 다 올 수 있어
// (IP, UA, KST 날짜) 하나로 합친다 = 한 사람·하루 1. 운영자 IP·헤드리스·자동화 UA(isHumanUserAgent)·우리 시험 표식(Referer에 gk_test=1)은 뺀다.
const APP_CARD = /^(\S+) (.+?) "(?:POST|GET) (\/intent\/app-card(?:\?[^"]*)?) HTTP\/[\d.]+" (\d{3}) "([^"]*)" "([^"]*)"$/;

export type Surface = 'detail' | 'closed' | 'read' | 'home' | 'pro' | 'other' | 'none';
/** 클릭이 일어난 면 — Referer 경로로 나눈다(상세 /g/<slug>/ · 읽는 법 /g/<slug>/read/ · 홈 / · /pro/) */
export function surfaceOf(ref: string): Surface {
  if (!ref || ref === '-') return 'none';
  let path: string;
  try { path = new URL(ref).pathname; } catch { return 'none'; }
  if (path === '/') return 'home';
  if (/^\/pro\/?$/.test(path)) return 'pro';
  if (/^\/g\/[^/]+\/read\/?$/.test(path)) return 'read';
  if (/^\/g\/[^/]+\/?$/.test(path)) return 'detail';
  return 'other';
}

function appCardRows(text: string, o: CountOptions): { key: string; surface: Surface }[] {
  const ops = operatorsOf(o);
  const out: { key: string; surface: Surface }[] = [];
  const tested = new Set<string>(); // §34 AC-140 — ping은 Referer가 비어 표식이 안 잡히므로 같은 (IP,UA,날짜)에 gk_test 줄이 있으면 그 사람·날 전부 뺀다
  for (const line of text.split('\n')) {
    const m = APP_CARD.exec(line.trim());
    if (!m) continue;
    const [, t, xff, path, status, ref, ua] = m;
    const at = new Date(t);
    if (Number.isNaN(at.getTime())) continue;
    const day = kstDay(at);
    const ip = firstIp(xff);
    if (status !== '204' || day < o.since || matchOperatorCode(ip, ops) !== null || !isHumanUserAgent(ua)) continue;
    const key = `${ip}|${ua}|${day}`;
    if (hasTestMark({ uri: path, referer: ref })) tested.add(key);
    if (/[?&]action=card_view(?:&|$)/.test(path)) continue; // §61 노출은 클릭이 아니다(시험 표식은 위에서 먼저 잡는다)
    out.push({ key, surface: surfaceOf(ref) });
  }
  return out.filter((x) => !tested.has(x.key));
}

export function countAppCardClicks(text: string, o: CountOptions): number {
  return new Set(appCardRows(text, o).map((r) => r.key)).size;
}

/** 면별 문 클릭 — (IP, UA, 날짜, 면) 하나로 합친다. 한 사람이 두 면에서 누르면 면마다 1(합계는 사람·하루 1) */
export function countAppCardBySurface(text: string, o: CountOptions): Partial<Record<Surface, number>> {
  const seen = new Set<string>();
  const r: Partial<Record<Surface, number>> = {};
  for (const x of appCardRows(text, o)) {
    const k = `${x.key}|${x.surface}`;
    if (seen.has(k)) continue;
    seen.add(k);
    r[x.surface] = (r[x.surface] ?? 0) + 1;
  }
  return r;
}

export interface BridgeIntentStats {
  total: number;
  byDevice: { mobile: number; pc: number };
  byPage: Partial<Record<Surface, number>>;
  byAction: { cta_click: number; qr_open: number };
  /** SPEC §61 — 유입원별 카드 노출(card_view)·클릭(cta_click+qr_open), 사람·하루 1 */
  byChannel: Record<string, { view: number; click: number }>;
  excluded: { operator: number; test: number };
}

/** SPEC §58 — 브리지(/intent/app-card) 디바이스·면·행동별 집계. §57 운영자 IP·gk_test 세션 제외 일관 적용. */
export function countBridgeIntents(text: string, o: CountOptions): BridgeIntentStats {
  const ops = operatorsOf(o);
  const MOBILE = /iPhone|iPad|iPod|Android|Mobile/i;
  const VALID_PAGE = new Set<Surface>(['detail', 'closed', 'read', 'home', 'pro', 'other', 'none']);
  const VALID_SRC = new Set(['naver', 'google', 'chatgpt', 'direct', 'blog', 'other']);
  type Row = { key: string; device: 'mobile' | 'pc'; page: Surface; action: 'cta_click' | 'qr_open' | 'card_view'; src: string; op: boolean };
  const rows: Row[] = [];
  const tested = new Set<string>();
  const opSeen = new Set<string>();

  for (const line of text.split('\n')) {
    const m = APP_CARD.exec(line.trim());
    if (!m) continue;
    const [, t, xff, path, status, ref, ua] = m;
    const at = new Date(t);
    if (Number.isNaN(at.getTime())) continue;
    const day = kstDay(at);
    const ip = firstIp(xff);
    if (status !== '204' || day < o.since || !isHumanUserAgent(ua)) continue;
    const key = `${ip}|${ua}|${day}`;
    const isOp = matchOperatorCode(ip, ops) !== null;
    if (isOp) {
      opSeen.add(key);
      continue;
    }
    if (hasTestMark({ uri: path, referer: ref })) tested.add(key);

    const qs = path.includes('?') ? new URLSearchParams(path.slice(path.indexOf('?') + 1)) : new URLSearchParams();
    const rawDev = qs.get('device');
    const device: 'mobile' | 'pc' = rawDev === 'mobile' || rawDev === 'pc' ? rawDev : (MOBILE.test(ua) ? 'mobile' : 'pc');
    const rawPage = qs.get('page') as Surface | null;
    const page: Surface = rawPage && VALID_PAGE.has(rawPage) ? rawPage : surfaceOf(ref);
    const rawAction = qs.get('action');
    const action: 'cta_click' | 'qr_open' | 'card_view' = rawAction === 'qr_open' ? 'qr_open' : rawAction === 'card_view' ? 'card_view' : 'cta_click';
    const rawSrc = qs.get('src') ?? '';
    const src = VALID_SRC.has(rawSrc) ? rawSrc : 'direct';
    rows.push({ key, device, page, action, src, op: false });
  }

  const seenTotal = new Set<string>();
  const seenDev = new Set<string>();
  const seenPage = new Set<string>();
  const seenAction = new Set<string>();
  const excludedTest = new Set<string>();

  const out: BridgeIntentStats = {
    total: 0,
    byDevice: { mobile: 0, pc: 0 },
    byPage: {},
    byAction: { cta_click: 0, qr_open: 0 },
    byChannel: {},
    excluded: { operator: opSeen.size, test: 0 },
  };
  const seenCh = new Set<string>();

  for (const r of rows) {
    if (tested.has(r.key)) {
      excludedTest.add(r.key);
      continue;
    }
    const ch = (out.byChannel[r.src] ??= { view: 0, click: 0 });
    const kind = r.action === 'card_view' ? 'view' : 'click';
    const ck = `${r.key}|${r.src}|${kind}`;
    if (!seenCh.has(ck)) { seenCh.add(ck); ch[kind]++; }
    if (r.action === 'card_view') continue; // 노출은 클릭 합계·기기·면·행동에 넣지 않는다
    seenTotal.add(r.key);
    const dk = `${r.key}|${r.device}`;
    if (!seenDev.has(dk)) { seenDev.add(dk); out.byDevice[r.device]++; }
    const pk = `${r.key}|${r.page}`;
    if (!seenPage.has(pk)) { seenPage.add(pk); out.byPage[r.page] = (out.byPage[r.page] ?? 0) + 1; }
    const ak = `${r.key}|${r.action}`;
    if (!seenAction.has(ak)) { seenAction.add(ak); out.byAction[r.action]++; }
  }
  out.total = seenTotal.size;
  out.excluded.test = excludedTest.size;
  return out;
}

const PORTFOLIO_INTENT = /^(\S+) (.+?) "GET (\/intent\/portfolio\/(school|university|career)\/(entry|result|save|template|share|share-open|source|listing|toss)) HTTP\/[\d.]+" 204 "([^"]*)" "([^"]*)"$/;

/** 포트폴리오 실험의 모바일 이벤트. 같은 기기·날짜의 반복 요청은 한 건으로 집계한다. */
export function countPortfolioSteps(text: string, o: CountOptions): Record<string, Record<string, number>> {
  const ops = operatorsOf(o);
  const rows: Array<{ personKey: string; key: string; track: string; action: string }> = [];
  const tested = new Set<string>();
  for (const line of text.split('\n')) {
    const match = PORTFOLIO_INTENT.exec(line.trim());
    if (!match) continue;
    const [, timestamp, xff, path, track, action, ref, ua] = match;
    const ip = firstIp(xff);
    const at = new Date(timestamp);
    if (!ip || matchOperatorCode(ip, ops) !== null || Number.isNaN(at.getTime()) || !/iPhone|iPad|iPod|Android/.test(ua) || !isHumanUserAgent(ua)) continue;
    const day = kstDay(at);
    if (day < o.since) continue;
    const personKey = `${ip}|${ua}|${day}`;
    if (hasTestMark({ uri: path, referer: ref })) tested.add(personKey);
    rows.push({ personKey, key: [track, action, ip, ua, day].join('|'), track, action });
  }
  const seen = new Set<string>();
  const totals: Record<string, Record<string, number>> = { school: {}, university: {}, career: {} };
  for (const row of rows) {
    if (tested.has(row.personKey) || seen.has(row.key)) continue;
    seen.add(row.key);
    totals[row.track][row.action] = (totals[row.track][row.action] ?? 0) + 1;
  }
  return totals;
}

/** SPEC §61 AC-61-4 — 유입원별 착지(엣지 로그) → 카드 노출 → 클릭 한 줄. 착지는 사이트 전체 사람 착지(유입원 이름은 엣지 분류 그대로). */
export function bridgeFunnelLine(landBySource: Record<string, number>, byChannel: Record<string, { view: number; click: number }>): string {
  const keys = [...new Set([...Object.keys(landBySource), ...Object.keys(byChannel)])];
  keys.sort((a, b) => (landBySource[b] ?? 0) - (landBySource[a] ?? 0) || a.localeCompare(b));
  if (!keys.length) return '유입원별: 없음';
  return `유입원별: ${keys.map((k) => `${k} 착지 ${landBySource[k] ?? 0} · 노출 ${byChannel[k]?.view ?? 0} · 클릭 ${byChannel[k]?.click ?? 0}`).join(' | ')}`;
}
