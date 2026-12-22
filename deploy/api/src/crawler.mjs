// 스스로 이름을 밝힌 크롤러 판별 — 초안 새로 만들기를 막는 용도(사람 방문 집계 규칙은 src/domain/visitor.ts, 거긴 도구·앱 브라우저까지 넓게 뺀다).
// 앱 안 브라우저(NAVER·KAKAOTALK·DaumApps)와 우리 데우기 도구(node)는 막지 않는다. CUBOT은 휴대폰 이름.
const CRAWLER = /(?<!cu)bot(?:[\/;)\s]|$)|crawl|spider|slurp|compatible;|externalagent|externalfetcher|externalhit|webindexer|Yeti\/|Google(?:Other|-)|(?:ChatGPT|Claude|Perplexity)-User/i;
export const isCrawler = (ua) => CRAWLER.test(ua ?? '');
