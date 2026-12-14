// 사람 방문 판별(SPEC §15 Q5) — 봇 제외 규칙은 이 한 곳에만 둔다.
const PLATFORM = /^Mozilla\/5\.0 \((?:Windows NT|Macintosh|iPhone|iPad|Linux; Android|Android|X11|Linux)/;
const BOT = /bot|crawl|spider|slurp|Google(?:Other|-)|compatible;|Headless|Lighthouse|PTST|preview|scan|python|curl|wget|httpx|okhttp|java\/|go-http|node-fetch|axios|scrapy|facebookexternalhit|Yeti|Daum|GPT|ChatGPT|Claude|Perplexity|Bytespider|Amazon|Applebot|Keenable|Petal|Semrush|Ahrefs|Bing|Yandex|Baidu|monitor|uptime|check|Aside/i;

export function isHumanUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return false;
  return PLATFORM.test(ua) && !BOT.test(ua);
}

/** 취약점 스캐너가 두드리는 경로 — 한 번이라도 친 IP는 사람으로 세지 않는다 */
export const SCANNER_PATH = /(?:^|\/)\.(?:env|git|svn|aws|ht|DS_Store)|wp-|xmlrpc|\.php(?:$|\?)|phpmyadmin|\/cgi-bin|\/actuator|\/vendor\/|\/config\.(?:json|yml|js)|\/server-status|\.amplifyrc|README\.md$/i;

/** SPEC §61 — 착지 유입원 6종(앱 문 비콘·링크의 `src`/`ch`). 인라인 스크립트도 같은 표를 쓰도록 문자열로 내보낸다. */
export type BridgeChannel = 'naver' | 'google' | 'chatgpt' | 'direct' | 'blog' | 'other';
export const CHANNEL_RULES: ReadonlyArray<readonly [Exclude<BridgeChannel, 'direct' | 'other'>, string]> = [
  ['blog', '(^|\\.)(tistory\\.com|velog\\.io|brunch\\.co\\.kr|medium\\.com|blog\\.naver\\.com|cafe\\.naver\\.com)$'],
  ['naver', '(^|\\.)naver\\.(com|net)$'],
  ['google', '(^|\\.)google\\.'],
  ['chatgpt', '(^|\\.)(chatgpt\\.com|openai\\.com)$'],
];
const CHANNEL_RES = CHANNEL_RULES.map(([n, s]) => [n, new RegExp(s)] as const);

/** referrer → 유입원. 같은 사이트 안 이동은 null(처음 착지의 유입원을 덮지 않는다). 빈 값 = direct, 읽을 수 없는 값 = other. */
export function classifyReferrer(ref: string | null | undefined, ownHost?: string): BridgeChannel | null {
  if (!ref) return 'direct';
  let host: string;
  try { host = new URL(ref).hostname; } catch { return 'other'; }
  if (ownHost && host === ownHost) return null;
  for (const [name, re] of CHANNEL_RES) if (re.test(host)) return name;
  return 'other';
}
