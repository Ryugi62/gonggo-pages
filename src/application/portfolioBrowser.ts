import { PORTFOLIO, PORTFOLIO_TOSS_URL, TRACKS, type Track } from '../portfolio/content.ts';
import { portfolioHref } from '../portfolio/render.ts';
import { selectedExampleId } from '../portfolio/select.ts';

type Surface = 'web' | 'toss';
type Entry = Track | 'hub';
type Action = 'entry' | 'result' | 'save' | 'template' | 'share' | 'share-open' | 'source' | 'listing' | 'toss';
type NativeShare = (message: string, track: Track, id: string) => Promise<void>;
type Measure = (action: Action, track: Entry) => void;
const STORAGE_KEY = 'gonggo-portfolio-saved-v1';
const validTrack = (value: unknown): value is Track => TRACKS.some((t) => t === value);

function savedIds(track: Track): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(`${STORAGE_KEY}-${track}`) ?? '[]');
    return Array.isArray(ids) ? PORTFOLIO[track].examples.map((e) => e.id).filter((id) => ids.includes(id)) : [];
  } catch {
    return [];
  }
}

export function bindPortfolio(surface: Surface, log: Measure, nativeShare?: NativeShare): void {
  const page = document.querySelector<HTMLElement>('[data-pf-track]');
  if (!page) return;
  const track = page.dataset.pfTrack;
  if (track === 'hub') {
    const saved = page.querySelector<HTMLElement>('[data-pf-saved]');
    const list = page.querySelector('[data-pf-saved-list]');
    const refresh = () => {
      const links = TRACKS.flatMap((t) => PORTFOLIO[t].examples.filter((e) => savedIds(t).includes(e.id)).map((e) => {
        const anchor = document.createElement('a');
        anchor.href = `${portfolioHref(surface, t)}#${e.id}`;
        anchor.className = 'row';
        const text = document.createElement('span');
        text.className = 'rt';
        const b = document.createElement('b');
        b.textContent = e.title;
        const sub = document.createElement('span');
        sub.textContent = PORTFOLIO[t].label;
        text.append(b, sub);
        anchor.append(text);
        anchor.insertAdjacentHTML('beforeend', '<svg class="go" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
        return anchor;
      }));
      list?.replaceChildren(...links);
      if (saved) saved.hidden = !links.length;
    };
    refresh();
    window.addEventListener('pageshow', refresh);
    log('entry', track);
    return;
  }
  if (!validTrack(track)) return;

  const data = PORTFOLIO[track];
  const examples = [...page.querySelectorAll<HTMLElement>('[data-pf-example]')];
  const choices = [...page.querySelectorAll<HTMLAnchorElement>('[data-pf-choice]')];
  const status = page.querySelector<HTMLElement>('[data-pf-status]')!;
  const cta = document.querySelector<HTMLAnchorElement>('.cta[data-pf-template]');
  const selection = () => data.examples.find((e) => e.id === selectedExampleId(track, location.hash))!;
  const resultLogged = new Set<string>();

  const render = () => {
    const selected = selection();
    const ids = savedIds(track);
    for (const example of examples) {
      example.hidden = example.id !== selected.id;
      const save = example.querySelector<HTMLButtonElement>('[data-pf-save]')!;
      const isSaved = ids.includes(example.id);
      save.setAttribute('aria-pressed', String(isSaved));
      // §47 AC-216 — 저장 뒤에도 같은 btn secondary 모양, 글자 「저장했어요」 + 체크(다시 누르면 뺀다)
      if (isSaved) save.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>저장했어요';
      else save.textContent = data.save;
    }
    for (const choice of choices) {
      const on = selected.id === choice.dataset.pfChoice;
      choice.classList.toggle('on', on);
      if (on) choice.setAttribute('aria-current', 'true');
      else choice.removeAttribute('aria-current');
    }
    const opportunities = [...page.querySelectorAll<HTMLElement>('[data-pf-closes]')];
    for (const item of opportunities) item.hidden = Date.parse(item.dataset.pfCloses ?? '') <= Date.now();
    page.querySelector<HTMLElement>('[data-pf-empty]')!.hidden = opportunities.some((item) => !item.hidden);
    if (location.hash && !resultLogged.has(selected.id)) {
      resultLogged.add(selected.id);
      log('result', track);
    }
  };

  const exampleOf = (element: HTMLElement) => element.closest<HTMLElement>('[data-pf-example]') ?? page.querySelector<HTMLElement>(`#${selection().id}`)!;
  const tell = (element: HTMLElement, message: string) => {
    const actions = exampleOf(element).querySelector<HTMLElement>('.pf-actions')!;
    let note = actions.querySelector<HTMLElement>('.pf-feedback');
    if (!note) {
      note = document.createElement('p');
      note.className = 'pf-feedback';
      note.setAttribute('role', 'status');
      actions.append(note);
    }
    note.textContent = message;
    status.textContent = '';
  };

  const copy = async (element: HTMLElement, text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      tell(element, message);
      if (element === cta) { // §47 AC-214 — CTA 글자로 성공을 바로 보인다(1.5초)
        const label = cta.dataset.pfLabel ?? cta.textContent ?? '';
        cta.dataset.pfLabel = label;
        cta.textContent = '복사했어요';
        setTimeout(() => { cta.textContent = label; }, 1500);
      }
    } catch {
      const fallback = exampleOf(element).querySelector<HTMLElement>('[data-pf-copy-fallback]')!;
      const field = fallback.querySelector('textarea')!;
      fallback.hidden = false;
      field.value = text;
      field.focus({ preventScroll: true });
      field.select();
      fallback.scrollIntoView({ block: 'center', behavior: 'smooth' }); // 하단 고정 CTA에 가리지 않게 가운데로(§45 AC-204)
    }
  };

  const share = async (element: HTMLElement, title: string, description: string, id: string) => {
    const url = new URL(page.dataset.pfShareUrl!);
    url.searchParams.set('from', 'share');
    url.hash = id;
    const fallbackUrl = surface === 'toss' ? PORTFOLIO_TOSS_URL : url.href;
    const text = `${title}\n${description}`;
    try {
      if (nativeShare) await nativeShare(text, track, id);
      else if (navigator.share) await navigator.share({ title, text: description, url: fallbackUrl });
      else await copy(element, `${text}\n${fallbackUrl}`, '보낼 내용과 링크를 복사했어요.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      await copy(element, `${text}\n${fallbackUrl}`, '보낼 내용과 링크를 복사했어요.');
    }
    log('share', track);
  };

  const params = new URLSearchParams(location.search);
  const direct = surface === 'toss' && !location.hash ? data.examples.find((e) => e.id === params.get('choice')) : undefined;
  if (direct) history.replaceState(null, '', '#' + direct.id);
  log('entry', track);
  if (direct || params.get('from') === 'share') log('share-open', track);
  page.querySelectorAll<HTMLElement>('[data-pf-enhanced]').forEach((el) => { el.hidden = false; });
  render();
  window.addEventListener('hashchange', render);
  window.addEventListener('pageshow', render);

  const template = (element: HTMLElement) => {
    const current = data.examples.find((e) => e.id === exampleOf(element).id)!;
    log('template', track);
    void copy(element, `${current.title}\n\n${current.steps.map((s, i) => `${i + 1}. ${s}\n   내 기록: `).join('\n\n')}`, '작성 양식을 복사했어요. 메모 앱에 붙여 넣어 채워 보세요.');
  };
  cta?.addEventListener('click', (event) => { event.preventDefault(); template(cta); });

  page.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('button, a');
    if (!button) return;
    if (button.dataset.pfChoice && button instanceof HTMLAnchorElement && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      if (location.hash !== button.hash) history.pushState(null, '', button.hash);
      render();
      return;
    }
    const action = button.dataset.pfAction;
    if (action === 'source' || action === 'listing' || action === 'toss') log(action, track);

    const current = data.examples.find((e) => e.id === button.closest('[data-pf-example]')?.id);
    if (!current) return;
    if (button.hasAttribute('data-pf-save')) {
      const ids = new Set(savedIds(track));
      const removing = ids.delete(current.id);
      if (!removing) ids.add(current.id);
      try {
        localStorage.setItem(`${STORAGE_KEY}-${track}`, JSON.stringify([...ids]));
        render();
        tell(button, removing ? '저장 목록에서 뺐어요.' : '이 기기에 저장했어요. 포트폴리오 준비 목록에서 다시 볼 수 있어요.');
        if (!removing) log('save', track);
      } catch {
        tell(button, '이 기기에 저장할 수 없어요. 작성 양식을 복사해 보세요.');
      }
    }
    if (button.hasAttribute('data-pf-share')) {
      void share(button, current.title, current.next, current.id);
    }
  });
}
