// SPEC §125 — 팀원 찾기 화면을 움직인다: 주소, 기록, 통신, 누르기. 무엇을 보일지는 teamView, 규칙은 domain/teamHub.
import { kstNow, decodePool } from './startFlow.ts';
import { recoverSaved } from './savedFlow.ts';
import { pickListingSlug, teamCardText } from './teamCard.ts';
import { copyFailLine } from './toast.ts';
import { createTeamClient } from './teamClient.ts';
import { toDom, type Node_ } from './viewNode.ts';
import { FIRST_ROWS, FIRST_TEAMS, STEP, eventOf, previewBox, searchRows, sheetView, view, type HubState, type Req, type Sheet } from './teamView.ts';
import { TEAM_MAX, openNeeds, NO_FILTER, cleanUrl, draftFrom, draftToKeep, isRecruiting, newDraft, openPosts, pickEvent, postBody, postProblems, profileBody, profileProblems, readRoute, settled, urlOf, type Board, type Draft, type Filter } from '../domain/teamHub.ts';
import type { TeamEvent } from '../domain/teamPick.ts';

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string): boolean => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const STARS = 'gk_team_stars', FORM = 'gk_team_form', COUNT = 'gk_team_n', LAST = 'gk_team_g';
const readStars = (): Set<string> => { try { const v: unknown = JSON.parse(read(STARS) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []); } catch { return new Set(); } };
type Mark = { d?: number; y?: number; f?: Filter; m?: number; t?: number; done?: boolean; sheet?: boolean };
/** 다시 그린 뒤 같은 단추를 찾는 표 — data 칸 이름과 값 */
const signOf = (e: Element | null): string | null => {
  if (!e) return null;
  const a = [...e.attributes].filter((x) => x.name.startsWith('data-') && x.name !== 'data-go');
  return a.length ? e.tagName + a.map((x) => `[${x.name}="${CSS.escape(x.value)}"]`).join('') : e.getAttribute('href') ? `${e.tagName}[href="${CSS.escape(e.getAttribute('href')!)}"]` : null;
};

export function mountTeamHub(root: HTMLElement, dialog: HTMLDialogElement, toastBox: HTMLElement): void {
  const mem: Record<string, string> = {};
  const client = createTeamClient({ fetch: (u, i) => fetch(u, i), getItem: (k) => read(k) ?? mem[k] ?? null, setItem: (k, v) => { if (!write(k, v)) mem[k] = v; }, random: (n) => crypto.getRandomValues(new Uint8Array(n)) });
  const mark = (): Mark => (history.state as Mark | null) ?? {};
  const now = kstNow();
  const s: HubState = { route: readRoute(location.search, location.hash), today: now.today, hm: now.hm, status: 'load', error: '', events: new Map(), board: null, me: null, inbox: [], outbox: [], stars: readStars(), filter: { ...NO_FILTER }, max: FIRST_ROWS, teamMax: FIRST_TEAMS, badge: 0, draft: newDraft(), problems: {}, busy: false, fail: '', done: null, people: { roles: [], status: 'none', rows: [], error: '' }, elig: '', depth: 0 };
  let sheet: Sheet | null = null, opener: string | null = null, onClosed: (() => void) | null = null, recruit: any = null, tick = 0, peopleTick = 0;
  try { s.draft = draftFrom(sessionStorage.getItem(FORM)); } catch { /* 새로 쓴다 */ }
  const keep = () => { try { sessionStorage.setItem(FORM, draftToKeep(s.draft)); } catch { /* 이번 화면에서만 */ } };
  history.scrollRestoration = 'manual';

  // --- 그리기 ---
  const seen = (host: Element, sign: string) => [...host.querySelectorAll<HTMLElement>(sign)].find((x) => x.getClientRects().length > 0);
  function put(host: Element, n: Node_) {
    const act = document.activeElement, sign = act && host.contains(act) ? signOf(act) : null;
    host.replaceChildren(...toDom(n));
    if (sign) seen(host, sign)?.focus({ preventScroll: true });
  }
  const draw = () => put(root, view(s));
  const drawSheet = () => { if (sheet) put(dialog.firstElementChild!, sheetView(s, sheet)); };
  let toastTimer = 0;
  const toast = (m: string) => { toastBox.textContent = m; toastBox.hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { toastBox.hidden = true; }, 3200); };
  const tellRecruiting = () => toast('이 공고는 이미 모집하고 있어요');
  const firstError = (host: Element) => { const e = host.querySelector('.tv-er'); if (!e) return; const box = e.closest('.tv-f') ?? e.previousElementSibling; const f = box?.querySelector<HTMLElement>('input:not([disabled]),select,button'); (box ?? e).scrollIntoView({ block: 'center' }); f?.focus({ preventScroll: true }); };

  // --- 주소와 기록 ---
  const snap = (extra: Mark = {}) => history.replaceState({ ...mark(), y: scrollY, f: s.filter, m: s.max, t: s.teamMax, ...extra }, '');
  let target = String();
  function enter(focus: boolean) {
    const m = mark(), k = kstNow();
    s.today = k.today; s.hm = k.hm; s.route = readRoute(location.search, location.hash); s.depth = m.d ?? 0;
    if (m.done && s.done) s.route.v = 'done';
    s.filter = m.f ?? { ...NO_FILTER }; s.max = m.m ?? FIRST_ROWS; s.teamMax = m.t ?? FIRST_TEAMS; s.problems = {}; s.fail = ''; s.elig = '';
    if (s.route.g) write(LAST, s.route.g);
    if (s.route.v === 'new' && s.route.g && s.draft.g !== s.route.g) { const e = eventOf(s, s.route.g); if (e) s.draft = pickEvent(s.draft, e); }
    if (s.draft.g && s.status === 'ok' && !eventOf(s, s.draft.g)) s.draft = pickEvent(s.draft, null);
    const twice = s.route.v === 'new' && isRecruiting(s.board, s.draft.g);
    if (twice) s.draft = pickEvent(s.draft, null);
    draw();
    scrollTo(0, m.y ?? 0);
    if (twice) tellRecruiting();
    if (focus) root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    if (s.status !== 'ok') return;
    if (focus && s.board?.registered && s.route.v !== 'new') void refresh();
    else if (s.route.v === 'people') void loadPeople();
    if (s.route.v === 'contest') void loadElig();
  }
  function go(url: string) { snap(); history.pushState({ ...(url.startsWith('/team/?p=') ? { f:s.filter } : {}), d: (mark().d ?? 0) + 1 } satisfies Mark, '', url); toastBox.hidden = true; enter(true); }
  function goBack() { if ((mark().d ?? 0) > 0) history.back(); else go(urlOf('home')); }
  let scrollTimer = 0;
  addEventListener('scroll', () => { clearTimeout(scrollTimer); scrollTimer = window.setTimeout(() => { if (!sheet) history.replaceState({ ...mark(), y: scrollY }, ''); }, 120); }, { passive: true });
  addEventListener('popstate', () => {
    clearTimeout(scrollTimer);
    if (sheet) { hideSheet(); return; }
    enter(true);
  });

  // --- 작은 창: 기록 한 칸을 쌓아 뒤로 가기가 창만 닫는다 ---
  function openSheet(x: Sheet, from: Element | null) {
    const first = !sheet;
    sheet = x; s.fail = ''; s.problems = {};
    if (first) { opener = signOf(from); snap(); history.pushState({ ...mark(), sheet: true }, ''); }
    dialog.firstElementChild!.replaceChildren(...toDom(sheetView(s, x)));
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>('#tv-sh')?.focus();
    toastBox.hidden = true;
  }
  function hideSheet() {
    sheet = null; if (dialog.open) dialog.close();
    draw();   // 창을 연 사이 바뀐 자료
    if (opener) (seen(root, opener) ?? root.querySelector<HTMLElement>('h1'))?.focus({ preventScroll: true });
    const f = onClosed; onClosed = null; f?.();
  }
  const closeSheet = (then?: () => void) => { if (!sheet) { then?.(); return; } onClosed = then ?? null; history.back(); };
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeSheet(); });

  // --- 자료 ---
  async function loadEvents(): Promise<TeamEvent[]> {
    const r = await fetch('/team/pool.json', { signal: AbortSignal.timeout?.(12000) });
    if (!r.ok) throw Error('공고 목록');
    return r.json();
  }
  /** 합쳐졌거나 목록 밖인 공고도 이름을 찾는다. 못 찾아도 화면은 그대로 뜬다 */
  async function fill(slugs: (string | null | undefined)[]) {
    const want = [...new Set(slugs.filter((x): x is string => !!x && !s.events.has(x)))];
    if (!want.length) return;
    try {
      const rows = await recoverSaved(want, []), map = new Map(s.events);
      for (const r of rows) map.set(r.slug, { slug: r.slug, name: r.name, org: r.organizer || r.category, deadline: r.deadline, time: r.deadlineTime ?? null, topic: 7, prize: r.prize || null, pick: false });
      s.events = map;
    } catch { /* 이름 없이 */ }
  }
  /** 모집 글과 내 것을 새로 받는다. 받는 사이에 내가 뭘 했으면 버린다 */
  async function pull(): Promise<string | null> {
    const at = ++tick, b = await client.board();
    if (at !== tick) return null;
    if (!b.ok) return b.message;
    const board = b.data as Board;
    let me = null as HubState['me'], inbox: Req[] = [], outbox: Req[] = [];
    if (board.registered) {
      const [p, i, o, r] = await Promise.all([client.myProfile(), client.requests('in'), client.requests('out'), client.myRecruit()]);
      if (at !== tick) return null;
      for (const x of [p, i, o, r]) if (!x.ok) return x.message;
      if (p.ok) me = p.data; if (i.ok) inbox = i.data.requests; if (o.ok) outbox = o.data.requests; if (r.ok) recruit = r.data;
    } else recruit = null;
    await fill([...board.posts.map((p) => p.slug), s.route.g]);
    if (at !== tick) return null;
    Object.assign(s, { board, me, inbox, outbox });

    s.badge = inbox.filter(x => x.state === 'pending').length;
    write(COUNT, String(openPosts(board).length));
    return null;
  }
  async function start() {
    s.status = 'load'; if (root.querySelector('[data-retry]')) draw();
    try {
      const [list, why] = await Promise.all([loadEvents(), pull()]);
      const map = new Map(list.map((e) => [e.slug, e] as const));
      for (const [k, v] of s.events) if (!map.has(k)) map.set(k, v);
      s.events = map;
      await fill([s.route.g, s.draft.g]);
      s.status = why ? 'err' : 'ok'; s.error = why ?? '';
    } catch { s.status = 'err'; s.error = ''; }
    delete document.documentElement.dataset.tv;
    enter(false);
  }
  function focusRequest(id: string) {
    if (!id || s.route.v !== 'mine') return;
    const r = s.inbox.find(x => x.id === id);
    const row = [...root.querySelectorAll<HTMLElement>('[data-request],[data-team]')].find(el =>
      el.dataset.request === id || (r?.state === 'accepted' && r.listingSlug && el.dataset.team === r.listingSlug));
    row?.focus();
  }
  async function refresh(paint = true) {
    if (s.status !== 'ok' || s.busy) return;
    const seq = tick + 1;
    if (!sheet && ['mine','people','post'].includes(s.route.v)) {
      ++peopleTick; s.syncing = true; draw();
    }
    const error = await pull().catch(() => 'error');
    if (seq !== tick) return;
    s.syncing = false;
    if (error) {
      if (sheet || s.route.v === 'new') { toast('최신 모집 현황을 불러오지 못했어요'); return; }
      s.status = 'err'; s.error = '최신 모집 현황을 불러오지 못했어요'; draw(); return;
    }
    if (paint || !(sheet || s.route.v === 'new')) {
      if (s.route.v === 'people') await loadPeople(s.people.roles[0]);
      else draw();
      focusRequest(target); target = '';
    }
  }
  addEventListener('pageshow', (e) => { if (e.persisted) { s.stars = readStars(); void refresh(false); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void refresh(false); });
  addEventListener('storage', (e) => { if (e.key === STARS || e.key === null) { s.stars = readStars(); if (!sheet && s.route.v !== 'new') draw(); } });
  async function loadElig() {
    const g = s.route.g;
    try { const r = await fetch(`/app-data/g/${g}.json`); if (!r.ok) return; const j = await r.json(), q = j?.raw?.eligibilityQuote ?? j?.eligibilityQuote; if (typeof q === 'string' && s.route.v === 'contest' && s.route.g === g) { s.elig = q.length > 160 ? `${q.slice(0, 160)}…` : q; draw(); } } catch { /* 없어도 된다 */ }
  }

  // --- 사람 찾기: 역할을 고르면 내 모집 조건을 그 역할로 두고 후보를 받는다 ---
  async function loadPeople(pick?: string) {
    if (!s.board?.registered) { s.people.roles = pick ? [pick] : s.people.roles.length ? s.people.roles : ['기획']; draw(); return; }
    const mine = openPosts(s.board).find(p => p.mine && (!s.route.g || p.slug === s.route.g));
    const at = ++peopleTick, g = s.route.g ?? mine?.slug ?? null, other = !!g && recruit?.listingSlug !== g;
    const roles = [pick ?? (mine && openNeeds(mine)[0]?.role) ?? recruit?.needFields?.[0] ?? '기획'];
    s.people = { roles, status: 'load', rows: [], error: '' }; draw();
    const failed = (m: string) => { if (at === peopleTick) { s.people = { roles, status: 'err', rows: [], error: m }; if (s.route.v === 'people') draw(); } };
    if (pick || !recruit || other || recruit.needFields.join() !== roles.join()) {
      const slug = g ?? recruit?.listingSlug ?? null, r = await client.saveRecruit(roles, recruit?.title ?? '', recruit?.ideaLine ?? '', slug ? { slug, name: eventOf(s, slug)?.name ?? recruit?.listingName ?? slug } : null);
      if (at !== peopleTick) return; if (!r.ok) return failed(r.message);
      recruit = r.data.recruit;
    }
    const c = await client.candidates();
    if (at !== peopleTick) return; if (!c.ok) return failed(c.message);
    s.people = { roles, status: 'ok', rows: c.data.candidates, error: '' };
    if (s.route.v === 'people') draw();
  }

  // --- 보내기 ---
  async function run(ok: string, f: () => Promise<{ ok: boolean; message?: string }>) {
    if (s.busy) return false;
    s.busy = true;
    const r = await f(); s.busy = false;
    if (!r.ok) { toast(r.message!); await refresh(); return false; }
    await refresh();
    toast(ok); return true;
  }
  async function saveMe(): Promise<string | null> {
    if (s.board?.registered) return null;
    const r = await client.saveProfile(profileBody(s.draft));
    if (!r.ok) return r.message;
    s.board = { ...s.board!, registered: true }; s.me = { nickname: s.draft.nick.trim(), fields: [s.draft.field], chatUrl: s.draft.chat.trim() };
    return null;
  }
  async function submit() {
    if (s.busy) return;
    const e = eventOf(s, s.draft.g);
    s.fail = ''; s.problems = postProblems(s.draft, kstNow().today, e?.deadline ?? null, s.board!.registered);
    if (Object.keys(s.problems).length) { draw(); firstError(root); return; }
    s.busy = true; draw();
    const why = await saveMe();
    const r = why ? null : await client.boardAction('', postBody(s.draft));
    s.busy = false;
    if (!r?.ok) { s.fail = why ?? (r as { message: string }).message; draw(); return; }
    const d = s.draft, id = (r.data as { id: string }).id;
    s.done = { id, slug: d.g!, role: d.needs[0]!.role, region: d.region, slots: d.needs[0]!.slots, remaining: d.needs[0]!.slots, needs: d.needs.map(n => ({...n, remaining:n.slots})), until: d.until, mine: true, state: null, ...(d.meeting ? { meeting: d.meeting } : {}), ...(d.experience ? { experience: d.experience } : {}) };
    s.draft = newDraft(); keep();
    history.replaceState({ d: mark().d, done: true } satisfies Mark, '', urlOf('contest', d.g)); enter(true);
    await pull(); draw();
  }
  async function join(id: string) {
    if (s.busy) return;
    const role = s.draft.joinRole;
    if (!role) { s.fail = '지원할 역할을 골라 주세요'; drawSheet(); return; }
    s.fail = ''; s.problems = s.me ? {} : profileProblems(s.draft);
    if (Object.keys(s.problems).length) { drawSheet(); firstError(dialog); return; }
    s.busy = true; drawSheet();
    const why = await saveMe();
    const r = why ? null : await client.boardAction(`/${id}/join`, {role});
    s.busy = false;
    if (!r?.ok) { s.fail = why ?? (r as { message: string }).message; await pull();
      if (sheet?.k === 'join' && sheet.post.id === id) {
        const post = s.board?.posts.find(p => p.id === id);
        if (!post || !openNeeds(post).length) { s.fail = '모집이 끝났어요'; drawSheet(); return; }
        sheet.post = post;
        const open = openNeeds(post);
        if (!open.some(n => n.role === role)) s.draft.joinRole = open.length === 1 ? open[0]!.role : '';
        drawSheet();
      }
      return; }
    await pull(); keep();
    closeSheet(() => { draw(); root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); toast('지원을 보냈어요. 답은 내 팀에서 봐요'); });
  }
  async function copy(text: string, ok: string) {
    try { await navigator.clipboard.writeText(text); toast(ok); return; } catch { /* 아래로 */ }
    const ta = document.createElement('textarea'); ta.value = text; ta.readOnly = true; ta.style.cssText = 'position:fixed;opacity:0';
    (sheet ? dialog : document.body).append(ta); ta.select(); const done = document.execCommand('copy'); ta.remove();
    toast(done ? ok : copyFailLine('글을 길게 눌러 복사해 주세요'));
  }
  async function openCard(slug: string, from: Element) {
    const g = slug || pickListingSlug('', read(LAST), []);
    let listing: { name: string; url: string; deadline: string | null; track?: string } | null = null;
    if (g) try { const l = decodePool(await (await fetch('/start/pool.json')).json()).find((x) => x.slug === g); if (l) listing = { name: l.name, url: l.url, deadline: l.deadline, track: l.track }; } catch { /* 공고 없이 */ }
    const rows = [...s.inbox, ...s.outbox].filter((r) => r.state === 'accepted' && (!slug || r.listingSlug === slug));
    const text = teamCardText({ slug: listing ? g : null, listing, recruit: { title: recruit?.title ?? '', ideaLine: recruit?.ideaLine || rows.find((r) => r.ideaLine)?.ideaLine || '' }, me: { nickname: s.me!.nickname, fields: s.me!.fields }, peers: [...new Map(rows.map((r) => [r.peer.id, { nickname: r.peer.nickname, fields: r.peer.fields }])).values()], today: kstNow().today, origin: location.origin });
    openSheet({ k: 'card', text }, from);
  }

  // --- 누르기 ---
  function press(e: MouseEvent) {
    const t = (e.target as Element).closest<HTMLElement>('a,button'); if (!t) return;
    const d = t.dataset;
    if (t.tagName === 'A') {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      if ('back' in d) { e.preventDefault(); goBack(); } else if ('go' in d) { e.preventDefault(); const u = t.getAttribute('href')!, to = new URL(u, location.href), r = readRoute(to.search, to.hash); if (r.v === 'new' && isRecruiting(s.board, r.g)) tellRecruiting(); else if (u === location.pathname + location.search + location.hash && r.v === 'mine') void refresh(); else if (u !== location.pathname + location.search + location.hash || s.route.v === 'done') { target = d.target ?? ''; go(u); } else scrollTo(0, 0); }
      return;
    }
    if (s.status === 'load') {   // 받는 중에 고른 주제는 기억했다가 자료가 오면 쓴다
      if (d.topic) { const n = Number(d.topic), on = s.filter.topic !== n; root.querySelectorAll('[data-topic]').forEach((x) => x.setAttribute('aria-pressed', String(on && x === t))); s.filter = { ...s.filter, topic: on ? n : null }; snap(); }
      return;
    }
    if ('x' in d) closeSheet();
    else if ('retry' in d) void start();
    else if ('repeople' in d) void loadPeople(s.people.roles.length === 1 ? s.people.roles[0] : undefined);
    else if (d.topic) { const n = Number(d.topic); s.filter = { ...s.filter, topic: s.filter.topic === n ? null : n }; s.max = FIRST_ROWS; draw(); snap(); }
    else if (d.pick === 'f.role') { s.filter = { ...s.filter, role: s.filter.role === d.val ? '' : d.val! }; s.teamMax = FIRST_TEAMS; draw(); snap(); }
    else if (d.pick === 'people') void loadPeople(d.val);
    else if (d.pick === 'joinRole') { s.draft.joinRole = d.val!; s.fail = ''; drawSheet(); }
    else if (d.pick === 'role' || d.slot) {
      const role = d.slot ? d.role! : d.val!, rows = s.draft.needs;
      const total = rows.reduce((a,n) => a+n.slots,0);
      if (d.slot) {
        const delta = Number(d.slot);
        if (total + delta <= TEAM_MAX) s.draft.needs = rows.map(n => n.role === role ? {...n, slots:Math.max(1,n.slots+delta)} : n);
      } else if (rows.some(n => n.role === role)) s.draft.needs = rows.filter(n => n.role !== role);
      else if (total < TEAM_MAX) rows.push({role, slots:1});
      if (s.draft.needs.length) delete s.problems.role;
      keep(); draw();
    }
    else if (d.pick) { const k = d.pick as 'meeting' | 'experience'; s.draft = { ...s.draft, [k]: s.draft[k] === d.val ? '' : d.val! }; keep(); draw(); }
    else if ('more' in d) openSheet({ k: 'more' }, t);
    else if ('clear' in d) { s.filter = { ...NO_FILTER, topic: s.filter.topic }; draw(); closeSheet(() => snap()); }
    else if ('moret' in d) { s.teamMax += STEP; draw(); snap(); }
    else if ('morec' in d) { const n = root.querySelectorAll('.tv-ls a').length; s.max += STEP; draw(); snap(); root.querySelectorAll<HTMLElement>('.tv-ls a')[n]?.focus({ preventScroll: true }); }
    else if (d.setg) { if (isRecruiting(s.board, d.setg)) { tellRecruiting(); return; } s.draft = pickEvent(s.draft, eventOf(s, d.setg)!); delete s.problems.g; delete s.problems.until; keep(); draw(); root.querySelector<HTMLElement>('[data-ung]')?.focus({ preventScroll: true }); }
    else if ('ung' in d) { s.draft = pickEvent(s.draft, null); keep(); draw(); root.querySelector<HTMLElement>('[data-n=q]')?.focus({ preventScroll: true }); }
    else if ('submit' in d) void submit();
    else if (d.join) { const post = s.board!.posts.find((p) => p.id === d.join); if (post) {
      const open = openNeeds(post), matches = open.filter(n => s.me?.fields.includes(n.role));
      s.draft.joinRole = open.length === 1 ? open[0]!.role : open.find(n => n.role === s.filter.role)?.role ?? (matches.length === 1 ? matches[0]!.role : '');
      openSheet({ k: 'join', post }, t);
    } }
    else if (d.send) void join(d.send);
    else if (d.star) {
      const all = readStars(), add = !all.has(d.star); if (add) all.add(d.star); else all.delete(d.star);
      if (!write(STARS, JSON.stringify([...all]))) { toast('기기에 저장하지 못했어요. 저장 공간을 확인해 주세요'); return; }
      s.stars = all; draw(); toast(add ? '이 기기의 관심 팀에 담았어요' : '관심 팀에서 뺐어요');
    }
    else if (d.acc) void run('수락했어요. 오픈채팅으로 이야기해 보세요', () => client.accept(d.acc!)).then(() => focusRequest(d.acc!));
    else if (d.dec) void run('거절했어요', () => client.decline(d.dec!)).then(() => focusRequest(d.dec!));
    else if (d.cancel) void run('취소했어요', () => client.cancel(d.cancel!));
    else if (d.ask) { t.setAttribute('disabled', ''); void run(`${d.nick}님에게 ${s.people.roles[0]} 역할로 물어봤어요. 답은 내 팀에서 봐요`, () => client.sendRequest(d.ask!)); }
    else if (d.close) openSheet({ k: 'close', id: d.close }, t);
    else if (d.doclose) closeSheet(() => void run('모집을 마쳤어요', () => client.boardAction(`/${d.doclose}/close`, {})));
    else if (d.dots) openSheet({ k: 'dots', id: d.dots, nick: d.nick! }, t);
    else if (d.toblock) openSheet({ k: 'block', id: d.toblock, nick: d.nick! }, t);
    else if (d.toreport) openSheet({ k: 'report', id: d.toreport, nick: d.nick! }, t);
    else if (d.doblock) closeSheet(() => void run(`${d.nick}님을 차단했어요`, () => client.block(d.doblock!)));
    else if (d.doreport) closeSheet(() => void run('신고를 받았어요. 이 분은 내 목록에서 숨겼어요', () => client.report(d.doreport!, d.why!)));
    else if (d.copy) void copy(`${location.origin}${urlOf('contest', d.copy)}`, '주소를 복사했어요');
    else if ('card' in d) void openCard(d.card!, t);
    else if ('docopy' in d && sheet?.k === 'card') void copy(sheet.text, '복사했어요');
    else if ('share' in d && sheet?.k === 'card') { const text = sheet.text; if (typeof navigator.share !== 'function') void copy(text, '복사했어요'); else navigator.share({ text }).catch((x: DOMException) => { if (x?.name !== 'AbortError') void copy(text, '복사했어요'); }); }
  }
  function type(e: Event) {
    const el = e.target as HTMLInputElement, n = el.dataset.n; if (!n) return;
    if (n.startsWith('f.')) { if (e.type !== 'change') return; s.filter = { ...s.filter, [n.slice(2)]: el.value }; s.teamMax = FIRST_TEAMS; draw(); drawSheet(); return; }
    s.draft = { ...s.draft, [n]: el.type === 'checkbox' ? el.checked : el.value } as Draft; keep();
    if (n === 'q') { if (e.type === 'input') document.getElementById('tv-found')!.replaceChildren(...toDom(searchRows(s))); return; }
    if (n === 'until') { el.previousElementSibling!.textContent = el.value ? `${Number(el.value.slice(5, 7))}월 ${Number(el.value.slice(8))}일` : '날짜 고르기'; }
    const prev = document.getElementById('tv-prev'); if (prev && s.route.v === 'new') prev.replaceChildren(...toDom(previewBox(s)));
    // 맞는 값이 된 순간 지운다. 칸을 떠날 때 지우면 화면이 밀려 다음 누름이 빗나간다
    const k = n as keyof typeof s.problems;
    if (s.problems[k] && settled(k, s.draft, kstNow().today, eventOf(s, s.draft.g)?.deadline ?? null)) { delete s.problems[k]; (e.currentTarget as Element).querySelector(`[data-er=${k}]`)?.remove(); }
  }
  for (const host of [root, dialog]) { host.addEventListener('click', press as EventListener); host.addEventListener('input', type); host.addEventListener('change', type); }
  // 날짜 칸은 보이는 글(1월 10일) 위에 덮여 있다 — 어디를 눌러도 달력이 열린다
  root.addEventListener('click', (e) => { const el = e.target as HTMLInputElement; if (el.type === 'date' && !el.disabled) try { el.showPicker(); } catch { /* 폰은 저절로 연다 */ } });

  const saved = new URLSearchParams(location.search).has('saved');
  history.replaceState(mark(), '', cleanUrl(location.pathname, location.search, location.hash));
  if (saved) toast('프로필을 저장했어요');
  void start();
}
