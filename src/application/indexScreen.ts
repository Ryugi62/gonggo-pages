import { FIRST_ROWS, nextLimit, splitIndex } from '../domain/indexWindow.ts';
import { bookmarks, parseSaved, toggleSaved, SAVED_KEY } from './savedFlow.ts';

export function mountIndex(root: HTMLElement) {
  const get = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const box = get<HTMLDetailsElement>('[data-index-soon]');
  const main = get<HTMLUListElement>('[data-index-main] ul.rows');
  const soon = get<HTMLUListElement>('[data-index-soon] ul.rows');
  const rows = Array.from(root.querySelectorAll<HTMLLIElement>('li[data-row-deadline]'));
  const count = get('[data-count=list]');
  const format = (n: number) => n.toLocaleString('ko-KR');
  const read = () => parseSaved(localStorage.getItem(SAVED_KEY));
  const marks = bookmarks(root, { load: async () => read(), changed: () => {}, toggle: async (slug: string) => {
    const slugs = toggleSaved(read(), slug);
    localStorage.setItem(SAVED_KEY, JSON.stringify(slugs));
    return { slugs };
  }});
  const bound = new WeakSet<HTMLLIElement>();
  function bind(row: HTMLLIElement) {
    if (bound.has(row) || innerWidth < 761) return;
    const a = row.querySelector<HTMLAnchorElement>('a.row')!;
    marks.add(row, a.pathname.split('/')[2], a.querySelector('b')!.textContent!);
    bound.add(row);
  }
  const state = () => ({main: FIRST_ROWS, soon: FIRST_ROWS, open: false, y: 0, ...history.state?.indexList});
  let limits = state();
  function save() {
    limits.open = box.open; limits.y = scrollY;
    history.replaceState({...history.state, indexList: limits}, '');
  }
  const cards = Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-lead-cards] a.cd'));
  const cardRows = cards.map(a => rows.find(r => r.querySelector('a')?.pathname === a.pathname));
  const buttons = {main: get<HTMLButtonElement>('[data-more=main]'), soon: get<HTMLButtonElement>('[data-more=soon]')};
  let groups = {main: rows, soon: [] as HTMLLIElement[]};
  type Group = keyof typeof groups;
  function render(key: Group) {
    const n = limits[key], list = groups[key], button = buttons[key];
    list.forEach((r,i) => {
      r.toggleAttribute('data-late',i >= n);
      if (i < n) bind(r);
    });
    button.hidden = n >= list.length;
    button.querySelector('span')!.textContent = button.hidden ? '' : `남은 ${format(list.length-n)}건`;
  }
  function more(key: Group, cause: 'scroll' | 'button') {
    const old = limits[key];
    if (buttons[key].hidden) return;
    limits[key] = nextLimit(old,cause);
    if (limits[key] === old) return;
    render(key);
    if (cause === 'button') groups[key][old]?.querySelector('a')?.focus({preventScroll:true});
    save();
  }
  function refresh() {
    const live = rows.filter(r => !r.hidden && !r.hasAttribute('data-off'));
    const end = new Date(Date.now()+9*3600000+2*86400000).toISOString().slice(0,10);
    const parts = splitIndex(live, r => r.dataset.rowDeadline! <= end, root.hasAttribute('data-fold'));
    const urgent = new Set(parts.soon);
    if (parts.soon.some(r=>r.parentElement!==soon) || Array.from(soon.children).some(r=>!urgent.has(r as HTMLLIElement))) {
      soon.replaceChildren(...parts.soon); main.replaceChildren(...rows.filter(r=>!urgent.has(r)));
    }
    const filtered = !!root.querySelector('[data-chip].on,[data-filter-applied]:not([hidden])');
    const leads = new Set<HTMLLIElement>();
    cards.forEach((a,i)=>{
      const row = cardRows[i];
      a.hidden = filtered || !row || !parts.main.includes(row);
      if (!a.hidden && row && i < (innerWidth>1100?3:innerWidth>760?2:1)) leads.add(row);
    });
    rows.forEach(r=>r.toggleAttribute('data-card-row',leads.has(r)));
    groups = {main:parts.main.filter(r=>!leads.has(r)), soon:parts.soon};
    count.textContent = format(live.length);
    box.hidden = !parts.soon.length;
    get('[data-soon-count]').textContent = `모레까지 마감하는 ${format(parts.soon.length)}건`;
    render('main'); render('soon');
    root.removeAttribute('data-unpaged');
  }
  box.open = limits.open;
  box.addEventListener('toggle',save);
  buttons.main.onclick = () => more('main','button');
  buttons.soon.onclick = () => more('soon','button');
  addEventListener('scroll',()=>{
    if (limits.main<90 && buttons.main.getBoundingClientRect().top<innerHeight+500) more('main','scroll');
  },{passive:true});
  root.addEventListener('click',e=>{if ((e.target as Element).closest('a[href]')) save()},true);
  addEventListener('pagehide',save);
  addEventListener('storage',e=>{if (!e.key || e.key===SAVED_KEY) void marks.load()});
  addEventListener('pageshow',e=>{if(e.persisted) void marks.load()});
  addEventListener('resize',refresh);
  if (root.querySelector('[data-chip]')) root.addEventListener('index-recount', refresh);
  else addEventListener('index-day', refresh);
  root.addEventListener('index-filter',()=>{
    limits = state(); box.open = limits.open; refresh();
    if (limits.y) requestAnimationFrame(()=>scrollTo(0,limits.y));
  });
  root.querySelectorAll<HTMLElement>('.pick-line ul').forEach(ul=>{
    function fade(){ ul.classList.toggle('more-r',ul.scrollWidth-ul.clientWidth-ul.scrollLeft>2); }
    function reveal(){
      const a=ul.querySelector<HTMLElement>(':focus,.on');
      if (a) {
        const b=a.getBoundingClientRect(), c=ul.getBoundingClientRect();
        if (b.left<c.left || b.right>c.right-28) ul.scrollLeft+=b.left-c.left-12;
      }
      fade();
    }
    ul.addEventListener('scroll',fade,{passive:true}); ul.addEventListener('focusin',reveal);
    new ResizeObserver(reveal).observe(ul); root.addEventListener('index-filter',reveal); reveal();
  });
  refresh(); void marks.load();
  if (limits.y) requestAnimationFrame(()=>scrollTo(0,limits.y));
}
