import { PORTFOLIO, PORTFOLIO_TOSS_URL, TRACKS, type Track } from '../portfolio/content.ts';
import { portfolioHref } from '../portfolio/render.ts';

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
        const item = document.createElement('li');
        const anchor = document.createElement('a');
        anchor.href = `${portfolioHref(surface, t)}#${e.id}`;
        anchor.textContent = e.title;
        anchor.className = 'pf-saved-link';
        item.append(anchor);
        return item;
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
  const fallback = page.querySelector<HTMLElement>('[data-pf-copy-fallback]')!;
  const field = fallback.querySelector('textarea')!;
  const selection = () => data.examples.find((e) => '#' + e.id === location.hash);
  const resultLogged = new Set<string>();

  const render = () => {
    const selected = selection();
    const ids = savedIds(track);
    for (const example of examples) {
      example.hidden = !!selected && example.id !== selected.id;
      const save = example.querySelector<HTMLButtonElement>('[data-pf-save]')!;
      const isSaved = ids.includes(example.id);
      save.setAttribute('aria-pressed', String(isSaved));
      save.textContent = isSaved ? '저장 해제' : data.save;
    }
    for (const choice of choices) {
      if (selected?.id === choice.dataset.pfChoice) choice.setAttribute('aria-current', 'true');
      else choice.removeAttribute('aria-current');
    }
    const opportunities = [...page.querySelectorAll<HTMLElement>('[data-pf-closes]')];
    for (const item of opportunities) item.hidden = Date.parse(item.dataset.pfCloses ?? '') <= Date.now();
    page.querySelector<HTMLElement>('[data-pf-empty]')!.hidden = opportunities.some((item) => !item.hidden);
    if (selected && !resultLogged.has(selected.id)) {
      resultLogged.add(selected.id);
      log('result', track);
    }
  };

  const tell = (element: HTMLElement, message: string) => {
    let note = element.parentElement?.querySelector<HTMLElement>('.pf-feedback');
    if (!note) {
      note = document.createElement('p');
      note.className = 'pf-feedback';
      note.setAttribute('role', 'status');
      element.after(note);
    }
    note.textContent = message;
    status.textContent = '';
  };

  const copy = async (element: HTMLElement, text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      tell(element, message);
    } catch {
      fallback.hidden = false;
      field.value = text;
      field.focus();
      field.select();
      tell(element, '아래 텍스트를 길게 눌러 복사해요.');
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

    if (button.hasAttribute('data-pf-op-share')) {
      void share(button, button.dataset.pfTitle!, button.dataset.pfMessage!, button.dataset.pfSlug!);
      return;
    }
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
    if (button.hasAttribute('data-pf-template')) {
      log('template', track);
      void copy(button, `${current.title}\n\n${current.steps.map((s, i) => `${i + 1}. ${s}\n   내 기록: `).join('\n\n')}`, '작성 양식을 복사했어요.');
    }
    if (button.hasAttribute('data-pf-share')) {
      void share(button, current.title, current.next, current.id);
    }
  });
}
