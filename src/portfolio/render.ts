import { OPPORTUNITIES, PORTFOLIO, PORTFOLIO_ORIGIN, PORTFOLIO_TOSS_URL, TRACKS, portfolioPath, type Track } from './content.ts';
import { appDoor } from '../domain/tossLink.ts';

// SPEC §42 — 메인 부품(.row·.chip·.btn·.crumb)으로 그린다. 상자 겹 ≤1, 토스 3D 이모지 없음(AC-185).
type Surface = 'web' | 'toss';
const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const portfolioHref = (surface: Surface, track?: Track) =>
  surface === 'web' ? portfolioPath(track) : track ? `portfolio-${track}.html` : 'portfolio.html';

const CHEVRON = '<svg class="go" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
// §46 AC-206 — 기기마다 모양이 달라지는 OS 이모지 대신 레포 안 SVG(글자 없음)
const GLYPH: Record<Track | 'hub' | 'empty', string> = {
  hub: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5h13l7 7v21a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z"/><path d="M24 5v7h7M14 20h12M14 26h8"/></svg>',
  university: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15l16-8 16 8-16 8z"/><path d="M11 19v8c0 2 4 4 9 4s9-2 9-4v-8M36 15v9"/></svg>',
  school: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="18" r="10"/><path d="M26 26l8 8M18 13v10M13 18h10"/></svg>',
  career: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="13" width="30" height="21" rx="4"/><path d="M15 13V9a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v4M5 22h30"/></svg>',
  empty: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14l15-8 15 8v14l-15 8-15-8z"/><path d="M5 14l15 8 15-8M20 22v14"/></svg>',
};
const glyph = (key: keyof typeof GLYPH) => `<span class="pf-glyph" aria-hidden="true">${GLYPH[key]}</span>`;
const row = (href: string, title: string, sub: string, extra = '') =>
  `<a class="row" href="${esc(href)}"${extra}><span class="rt"><b>${esc(title)}</b>${sub}</span>${CHEVRON}</a>`;
const crumb = (surface: Surface, track?: Track) => surface !== 'web' ? '' : track
  ? `<nav class="crumb" aria-label="위치"><a href="/">홈</a> › <a href="${portfolioHref(surface)}">포트폴리오 준비</a></nav>`
  : `<nav class="crumb" aria-label="위치"><a href="/">홈</a> › <span aria-current="page">포트폴리오 준비</span></nav>`;

/** 트랙 3개 = .rows > a.row (AC-180) */
export function renderPortfolioEntry(surface: Surface): string {
  return `<nav class="rows pf-tracks" aria-label="포트폴리오 준비">${TRACKS.map((track) =>
    row(portfolioHref(surface, track), PORTFOLIO[track].label, `<span>${esc(PORTFOLIO[track].audience)}</span>`)).join('')}</nav>`;
}

const saved = `<section data-pf-saved hidden><h2>이 기기에 저장한 예시</h2><div class="rows" data-pf-saved-list></div></section>`;

export function renderPortfolio(surface: Surface, track?: Track, now = Date.now(), known = new Set<string>()): string {
  if (!track) return `<div class="pf-page" data-pf-track="hub">${crumb(surface)}<header class="pf-hero">${glyph('hub')}<h1>다음 지원에 보여줄 한 장</h1><p>지금 상황을 고르면, 이미 한 일로 남길 작업물을 알려드려요.</p></header>${renderPortfolioEntry(surface)}${saved}</div>`;

  const c = PORTFOLIO[track];
  const examples = c.examples.map((e, i) => `<section class="pf-example" id="${e.id}" data-pf-example${i > 0 ? ' data-pf-later' : ''}>
    <h2>${esc(e.title)}</h2><dl><dt>지금 가진 재료</dt><dd>${esc(e.material)}</dd><dt>한 장에 담을 내용</dt>
    <dd><ol>${e.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></dd><dt>작성 예시</dt><dd><blockquote class="pf-quote">${esc(e.sample)}</blockquote></dd></dl>
    <div class="pf-next"><h3>오늘 해볼 일</h3><p>${esc(e.next)}</p></div>
    <div class="pf-actions" data-pf-enhanced hidden>
      <button type="button" class="btn secondary" data-pf-save aria-pressed="false">${esc(c.save)}</button>
      <button type="button" class="btn secondary" data-pf-share>${esc(c.share)}</button>
    </div>
    <div class="pf-fallback" data-pf-copy-fallback hidden><label for="pf-copy-${e.id}">자동 복사가 막혔어요. 아래 글을 선택해서 복사해요</label><textarea id="pf-copy-${e.id}" readonly></textarea></div>
  </section>`).join('');
  const opportunities = OPPORTUNITIES[track].filter((o) => Date.parse(o.closes) > now).map((o) => {
    const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }).format(new Date(o.closes));
    const time = o.closes.slice(11, 16);
    const inSite = known.has(o.slug);
    const href = inSite ? (surface === 'toss' ? `p/${o.slug}.html` : `/g/${o.slug}/`) : o.source;
    const attrs = ` id="${o.slug}" data-pf-closes="${o.closes}" data-pf-action="${inSite ? 'listing' : 'source'}"${inSite ? '' : ' target="_blank" rel="noopener" data-open-origin'}`;
    return row(href, o.title, `<span>${esc(o.host)} · ${date}${time === '23:59' ? '' : ' ' + time} 마감</span><span>${esc(o.audience)}</span>`, attrs);
  }).join('');
  const empty = `<div class="pf-empty" data-pf-empty${opportunities ? ' hidden' : ''}>${glyph('empty')}<p>지금 이어갈 공고가 없어요. 양식으로 먼저 정리해 두면 다음 공고에 바로 쓸 수 있어요.</p><a class="btn secondary" href="/c/contest/">공모전 둘러보기</a></div>`;
  const admissions = track === 'school'
    ? `<div class="rows">${row('https://www.adiga.kr/', '대입정보포털에서 모집요강 찾기', '<span>대입에 낼 자료는 대학별 요강을 확인해요</span>', ' target="_blank" rel="noopener" data-open-origin data-pf-action="source"')}</div>` : '';
  const door = appDoor();
  const toss = surface === 'web'
    ? `<div class="rows">${row(PORTFOLIO_TOSS_URL, door.label, '<span>토스의 공고콕 홈에서 포트폴리오 준비를 골라요</span>', ' target="_blank" rel="noopener" data-pf-action="toss"')}</div>` : '';
  return `<div class="pf-page" data-pf-track="${track}" data-pf-share-url="${PORTFOLIO_ORIGIN}${portfolioPath(track)}">
    ${crumb(surface, track)}${surface === 'web' ? '' : `<a class="pf-back" href="${portfolioHref(surface)}">다른 포트폴리오 보기</a>`}
    <header class="pf-hero">${glyph(track)}<p class="pf-audience">${esc(c.audience)}</p><h1>${esc(c.title)}</h1><p>${esc(c.intro)}</p></header>
    <h2 class="pf-pick">${esc(c.pick)}</h2>
    <nav aria-label="${esc(c.pick)}"><ul class="chips">${c.examples.map((e) => `<li><a class="chip gray" href="#${e.id}" data-pf-choice="${e.id}">${esc(e.choice)}</a></li>`).join('')}</ul></nav>
    ${examples}<p class="pf-muted">${esc(c.note)}</p>${admissions}
    <section class="pf-opportunities"><h2>이 작업을 이어갈 공고</h2><div class="rows">${opportunities}</div>${empty}</section>
    ${toss}<p class="pf-status" role="status" data-pf-status></p>
  </div>`;
}
