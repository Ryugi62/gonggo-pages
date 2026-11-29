import { OPPORTUNITIES, PORTFOLIO, PORTFOLIO_ORIGIN, PORTFOLIO_TOSS_URL, TRACKS, portfolioPath, type Track } from './content.ts';

type Surface = 'web' | 'toss';
const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const portfolioHref = (surface: Surface, track?: Track) =>
  surface === 'web' ? portfolioPath(track) : track ? `portfolio-${track}.html` : 'portfolio.html';

export function renderPortfolioEntry(surface: Surface): string {
  return `<nav class="pf-entries" aria-label="포트폴리오 준비">${TRACKS.map((track) =>
    `<a href="${portfolioHref(surface, track)}"><span>${esc(PORTFOLIO[track].audience)}</span><strong>${esc(PORTFOLIO[track].label)}</strong><span class="pf-chevron" aria-hidden="true">›</span></a>`).join('')}</nav>`;
}

const saved = `<section data-pf-saved hidden><h2>이 기기에 저장한 예시</h2><ul data-pf-saved-list></ul></section>`;
const resource = (url: string, label: string) =>
  `<a href="${esc(url)}" target="_blank" rel="noopener" data-open-origin data-pf-action="source">${esc(label)}</a>`;

export function renderPortfolio(surface: Surface, track?: Track, now = Date.now(), known = new Set<string>()): string {
  if (!track) return `<div class="pf-page" data-pf-track="hub"><header class="pf-hero"><h1>다음 지원에 보여줄 한 장</h1><p>이미 한 일과 이번 주 할 일을 고르면, 남길 작업물을 알려드려요.</p></header>${renderPortfolioEntry(surface)}${saved}</div>`;

  const c = PORTFOLIO[track];
  const examples = c.examples.map((e) => `<section class="pf-example" id="${e.id}" data-pf-example>
    <h2>${esc(e.title)}</h2><dl><dt>지금 가진 재료</dt><dd>${esc(e.material)}</dd><dt>한 장에 담을 내용</dt>
    <dd><ol>${e.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></dd></dl>
    <div class="pf-sample"><h3>작성 예시</h3><p>${esc(e.sample)}</p></div>
    <div class="pf-next"><h3>오늘 해볼 일</h3><p>${esc(e.next)}</p></div>
    <div class="pf-actions" data-pf-enhanced hidden>
      <button type="button" data-pf-save aria-pressed="false">${esc(c.save)}</button>
      <button type="button" data-pf-template>작성 양식 복사</button>
      <button type="button" data-pf-share>${esc(c.share)}</button>
    </div></section>`).join('');
  const opportunities = OPPORTUNITIES[track].filter((o) => Date.parse(o.closes) > now).map((o) => {
    const date = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone: 'Asia/Seoul' }).format(new Date(o.closes));
    const time = o.closes.slice(11, 16);
    const detail = surface === 'toss' ? `p/${o.slug}.html` : `/g/${o.slug}/`;
    return `<article class="pf-opportunity" id="${o.slug}" data-pf-closes="${o.closes}"><h3>${esc(o.title)}</h3>
      <p class="pf-muted">${esc(o.host)} · <time datetime="${o.closes}">${date}${time === '23:59' ? '' : ' ' + time}</time> 마감</p>
      <dl><dt>참가 대상</dt><dd>${esc(o.audience)}</dd><dt>만들 결과물</dt><dd>${esc(o.work)}</dd><dt>제출 전 확인</dt><dd>${esc(o.check)}</dd></dl>
      <div class="pf-links">${resource(o.source, '공식 모집 안내')}${known.has(o.slug) ? `<a href="${detail}" data-pf-action="listing">공고콕에서 자세히 보기</a>` : ''}</div>
      ${track === 'university' ? `<button type="button" data-pf-op-share data-pf-enhanced hidden data-pf-slug="${o.slug}" data-pf-title="${esc(o.title)}" data-pf-message="${esc(`${date} 마감 · ${o.audience} · ${o.work}`)}">이 공고 팀원에게 보내기</button>` : ''}</article>`;
  }).join('');
  const empty = '지금 연결할 수 있는 공고가 없어요. 위 양식으로 작업을 시작하고, 다음 공고에서 활용할 수 있어요.';
  const admissions = track === 'school'
    ? `<p class="pf-muted">${resource('https://www.adiga.kr/', '대입정보포털에서 모집요강 찾기')}</p>` : '';
  const toss = surface === 'web'
    ? `<a class="pf-toss" href="${PORTFOLIO_TOSS_URL}" data-pf-action="toss">토스에서 공고콕 열기</a><p class="pf-muted">토스의 공고콕 홈에서 포트폴리오 준비를 선택해요.</p>` : '';
  return `<div class="pf-page" data-pf-track="${track}" data-pf-share-url="${PORTFOLIO_ORIGIN}${portfolioPath(track)}">
    <a class="pf-back" href="${portfolioHref(surface)}">${surface === 'web' ? '‹ 포트폴리오 준비' : '다른 포트폴리오 보기'}</a>
    <header class="pf-hero"><p class="pf-audience">${esc(c.audience)}</p><h1>${esc(c.title)}</h1><p>${esc(c.intro)}</p></header>
    <h2 class="pf-pick">${esc(c.pick)}</h2>
    <nav class="pf-choices" aria-label="${esc(c.pick)}">${c.examples.map((e) => `<a href="#${e.id}" data-pf-choice="${e.id}">${esc(e.choice)}</a>`).join('')}</nav>
    <div class="pf-example-grid">${examples}</div><p class="pf-muted">${esc(c.note)}</p>${admissions}
    <section class="pf-opportunities"><h2>이 작업을 이어갈 공고</h2>${opportunities}<p class="pf-muted" data-pf-empty${opportunities ? ' hidden' : ''}>${empty}</p></section>
    ${toss}<p class="pf-status" role="status" data-pf-status></p>
    <div data-pf-copy-fallback hidden><label for="pf-copy-text">텍스트를 선택해 직접 복사해요</label><textarea id="pf-copy-text" readonly></textarea></div>
  </div>`;
}
