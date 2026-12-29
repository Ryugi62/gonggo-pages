// SPEC §125 — 팀원 찾기의 화면들. 상태를 받아 노드를 돌려준다(DOM, 통신 없음). 서버가 미리 그리는 첫 화면도 이 함수다.
import { SHELF_COLOR, SHELF_TOPICS, dayText, leftText, matchesQuery } from '@gonggokok/core';
import { teamRosters, listedRequests, boardTeamSizes, rosterLines, type RosterRequest } from '@gonggokok/core/team-roster';
import { CONTEST_TOPICS, daysTo, leadPicks, pickOrder, type TeamEvent } from '../domain/teamPick.ts';
import { FILTER_FROM, TEAM_MAX, cardRoles, leftOf, needsOf, openNeeds, filterTeams, moreCount, openPosts, urlOf, type Board, type Draft, type Filter, type Post, type Problems, type Route } from '../domain/teamHub.ts';
import { REPORT_REASONS, TEAM_FIELDS, TEAM_LIMITS } from '../domain/teamForm.ts';
import { h, kept, keptName, type Node_ } from './viewNode.ts';

export interface Peer { id: string; nickname: string; fields: string[]; awards?: { title: string; field: string }[]; bio?: string; publicPrefs?: string[]; chatUrl?: string }
export interface Req extends RosterRequest { postId?: string; invitation?: boolean; message?: string; needFields?: string[]; ideaLine?: string; peer: Peer }
export interface Cand extends Peer { requestState: string | null; requestId?: string }
export interface People { roles: string[]; status: 'load' | 'ok' | 'err' | 'none'; rows: Cand[]; error: string }
export interface HubState { syncing?: boolean;
  route: Route; today: string; hm: string; status: 'load' | 'ok' | 'err'; error: string;
  events: ReadonlyMap<string, TeamEvent>; board: Board | null; me: { nickname: string; fields: string[]; chatUrl?: string } | null; inbox: Req[]; outbox: Req[];
  stars: ReadonlySet<string>; filter: Filter; max: number; teamMax: number; badge: number;
  draft: Draft; problems: Problems; busy: boolean; fail: string; done: Post | null; people: People; elig: string; depth: number;
}
export const FIRST_ROWS = 14, FIRST_TEAMS = 8, STEP = 12;

const color = (e: TeamEvent | undefined) => `--c:${SHELF_COLOR[SHELF_TOPICS[e?.topic ?? 7] ?? '그 밖']}`;
const day = (d: string, s: HubState): Node_ => h('span', { class: 'nb' }, dayText(d, s.today));
const due = (d: string | null, s: HubState): Node_ => (d ? h('span', { class: 'nb' }, `${dayText(d, s.today)}까지`) : '상시 접수');
const left = (d: string, s: HubState): Node_ => { const t = leftText(d, s.today); return t && h('span', { class: daysTo(d, s.today) <= 3 ? 'nb soon' : 'nb' }, t); };
export const eventOf = (s: HubState, slug: string | null): TeamEvent | undefined => (slug ? s.events.get(slug) : undefined);
const nameOf = (s: HubState, slug: string, fallback?: string | null) => eventOf(s, slug)?.name ?? (fallback || '끝난 공고');
export const isLive = (e: TeamEvent, s: Pick<HubState, 'today' | 'hm'>): boolean => e.deadline === null || e.deadline > s.today || (e.deadline === s.today && (!e.time || e.time === '00:00' || e.time > s.hm));
const teamsOf = (s: HubState, slug: string): Post[] => openPosts(s.board).filter((p) => p.slug === slug);
const go = (href: string, cls: string, ...c: Node_[]) => h('a', { class: cls, href, 'data-go': true }, ...c);
const btn = (cls: string, data: Record<string, string | boolean>, ...c: Node_[]) => h('button', { type: 'button', class: cls, ...Object.fromEntries(Object.entries(data).map(([k, v]) => [k.startsWith('aria') || k === 'disabled' ? k : `data-${k}`, v])) }, ...c);
/** 역할과 인원 한 덩어리는 줄 끝에서 안 갈라진다 */
const pieces = (xs: readonly string[]): Node_ => xs.map((x, i) => [i > 0 && ' ', h('span', { class: 'nb' }, i < xs.length - 1 && !xs[i + 1]!.startsWith('외 ') ? `${x},` : x)]);
const many = (p: Post) => needsOf(p).length > 1;
const cond = (p: Post) => [p.region, p.meeting, p.experience].filter(Boolean).join(', ');

export function tabs(s: Pick<HubState, 'route' | 'badge'>): Node_ {
  const at = s.route.v === 'people' ? 1 : s.route.v === 'mine' ? 2 : 0;
  const tab = (i: number, href: string, text: string, n = 0) => h('a', { href, 'data-go': true, 'aria-current': at === i ? 'page' : null }, text, n > 0 && h('span', { class: 'tv-n', 'aria-label': `답할 것 ${n}개` }, n));
  return h('nav', { class: 'tv-tabs', 'aria-label': '팀원 찾기' }, tab(0, urlOf('home'), '모집 중인 팀'), tab(1, urlOf('people'), '사람 찾기'), tab(2, urlOf('mine'), '내 팀', s.badge));
}
const title = (text: Node_, cls = '') => h('h1', { tabindex: -1, class: cls || null }, text);
const back = (text = '뒤로') => h('a', { class: 'tv-back', href: urlOf('home'), 'data-back': true }, text);
const bar = (...c: Node_[]) => h('div', { class: 'tv-bar' }, ...c);
const chips = (key: string, all: readonly string[], on: readonly string[], cls = '', full = false) => h('div', { class: `tv-chips ${cls}`.trim(), role: 'group' }, all.map((x) => btn('tv-ch', { pick: key, val: x, 'aria-pressed': on.includes(x) ? 'true' : 'false', disabled: full && !on.includes(x) }, x)));
const select = (key: string, all: readonly string[], first: string, v: string, label = first) => h('select', { class: 'tv-in', 'data-n': key, 'aria-label': label }, h('option', { value: '' }, first), all.map((x) => h('option', { value: x, selected: x === v }, x)));
const err = (t: string | undefined, key?: keyof Problems) => t && h('p', { class: 'tv-er', 'data-er': key ?? null }, t);
const facts = (rows: (Node_[] | null | undefined | false | '')[]) => h('dl', { class: 'tv-facts' }, rows.map((r) => r && [h('dt', {}, r[0]), h('dd', {}, r[1], r[2] ? h('small', {}, r[2]) : null)]));
const empty = (head: string, text: string, act: Node_) => h('div', { class: 'tv-emp' }, h('h2', {}, head), text && h('p', {}, text), act);

const contestHref = (s: HubState, e: TeamEvent) => (teamsOf(s, e.slug).length ? urlOf('contest', e.slug) : urlOf('new', e.slug));
function lead(s: HubState, e: TeamEvent): Node_ {
  const n = teamsOf(s, e.slug).length;
  return h('a', { class: 'tv-cd', href: contestHref(s, e), 'data-go': true, style: color(e) }, h('small', {}, e.org), h('b', {}, keptName(e.name)),
    h('span', { class: 'ft' }, h('span', {}, due(e.deadline, s), h('small', {}, e.prize || (e.deadline ? leftText(e.deadline, s.today) : ''))), n ? h('span', { class: 'tg' }, `모집 중 ${n}팀`) : h('span', { class: 'nx' }, '팀원 모집하기')));
}
const eventRow = (s: HubState, e: TeamEvent, cls = ''): Node_ => { const n = teamsOf(s, e.slug).length; return go(contestHref(s, e), `tv-li ${cls}`.trim(), h('span', {}, h('b', {}, keptName(e.name)), h('small', {}, e.org, n ? `, 모집 중 ${n}팀` : '')), h('em', {}, due(e.deadline, s))); };
function teamCard(s: HubState, p: Post, named = true): Node_ {
  const e = eventOf(s, p.slug);
  return h('a', { class: 'tv-t1', href: urlOf('post', p.id), 'data-go': true, style: color(e) }, h('span', { class: many(p) ? 'r m' : 'r' }, h('b', {}, pieces(cardRoles(p, s.filter.role))), left(p.until, s)), h('span', { class: 'k' }, cond(p)), named && h('span', { class: 'n' }, h('i'), h('span', {}, keptName(nameOf(s, p.slug)))));
}
const picksOf = (s: HubState) => pickOrder([...s.events.values()].filter((e) => e.pick && isLive(e, s)), s.today);

function teamsBlock(s: HubState, open: Post[]): Node_ {
  if (!open.length) return null;
  const hit = filterTeams(open, s.filter), more = moreCount(s.filter);
  return h('section', { class: 'tv-sec', 'aria-labelledby': 'tv-teams' }, h('h2', { id: 'tv-teams' }, `지금 모집 중인 팀 ${open.length}`),
    open.length >= FILTER_FROM && h('div', { class: 'tv-chips tv-scr' }, (s.board?.roles ?? TEAM_FIELDS).map((r) => btn('tv-ch', { pick: 'f.role', val: r, 'aria-pressed': s.filter.role === r ? 'true' : 'false' }, r)), btn('tv-ch', { more: true, 'aria-pressed': more ? 'true' : 'false' }, more ? `조건 ${more}` : '조건')),
    hit.length ? h('div', { class: 'tv-teams' }, hit.slice(0, s.teamMax).map((p) => teamCard(s, p))) : empty('이 조건에 맞는 팀은 아직 없어요', '', btn('tv-go2', { clear: true }, '조건 지우기')),
    hit.length > s.teamMax && btn('tv-go2 tv-wide', { moret: true }, '모집 중인 팀 더 보기'));
}
export function homeView(s: HubState): Node_ {
  const open = openPosts(s.board), all = picksOf(s), picked = s.filter.topic === null ? all : all.filter((e) => e.topic === s.filter.topic);
  const leads = leadPicks(picked, 4), rest = picked.filter((e) => !leads.includes(e)), shown = rest.slice(0, s.max - 4);
  const topics = CONTEST_TOPICS.filter((t) => all.some((e) => e.topic === t));
  const zero = s.status === 'ok' && !open.length;
  return [tabs(s),
    h('div', { class: 'tv-hd tv-home' }, h('div', {}, title('같이 나갈 팀을 찾아요'), h('p', { class: 'tv-sub' }, zero ? '아직 모집 중인 팀이 없어요. 대회를 고르면 첫 모집 글을 올릴 수 있어요.' : '대회를 골라 모집 중인 팀에 지원하거나, 내가 먼저 팀원을 모집해요.')), go(urlOf('new'), 'tv-go', '팀원 모집하기')),
    s.status === 'load' && h('div', { id: 'tv-wait', class: 'tv-teams', hidden: true, 'aria-hidden': 'true' }),
    teamsBlock(s, open),
    h('section', { class: 'tv-sec', 'aria-label': '팀으로 나갈 수 있는 대회' }, open.length > 0 && h('h2', {}, '팀으로 나갈 수 있는 대회'),
      h('div', { class: 'tv-chips tv-scr', role: 'group', 'aria-label': '주제' }, topics.map((t) => btn('tv-ch', { topic: String(t), 'aria-pressed': s.filter.topic === t ? 'true' : 'false' }, SHELF_TOPICS[t]))),
      h('div', { class: 'tv-gr' }, leads.map((e) => lead(s, e))),
      h('div', { class: 'tv-ls' }, leads.slice(2).map((e) => eventRow(s, e, 'only-s')), shown.map((e) => eventRow(s, e))),
      rest.length > shown.length && btn('tv-go2 tv-wide', { morec: true }, '대회 더 보기')),
    bar(go(urlOf('new'), 'tv-go', '팀원 모집하기'))];
}

const panel = (s: HubState, e: TeamEvent, tag: 'h1' | 'p' = 'h1') => h('div', { class: 'tv-pn', style: color(e) }, h('p', {}, e.org), tag === 'h1' ? title(keptName(e.name)) : h('p', { class: 'nm' }, keptName(e.name)), h('div', {}, h('span', {}, due(e.deadline, s), e.deadline && leftText(e.deadline, s.today) ? [', ', leftText(e.deadline, s.today)] : null), e.prize && h('span', {}, kept(e.prize))));
const lost = (head: string, text: string) => [back(), title(head), h('p', { class: 'tv-sub' }, text), go(urlOf('home'), 'tv-go tv-lone', '모집 중인 팀 보기')];
export function contestView(s: HubState): Node_ {
  const e = eventOf(s, s.route.g);
  if (!e) return lost('공고를 찾지 못했어요', '접수가 끝났거나 주소가 바뀐 공고예요.');
  const t = teamsOf(s, e.slug), make = (cls: string) => go(urlOf('new', e.slug), cls, '이 대회로 팀원 모집하기');
  return [back(s.depth ? '뒤로' : '대회 고르기'), h('div', { class: 'tv-co' }, h('div', {}, panel(s, e), h('h2', {}, t.length ? `모집 중인 팀 ${t.length}` : '아직 모집 중인 팀이 없어요'), t.length ? h('div', { class: 'tv-teams' }, t.map((p) => teamCard(s, p, false))) : h('p', { class: 'tv-sub' }, '첫 모집 글을 올리면 이 대회를 보는 사람에게 보여요.')),
    h('div', { class: 'tv-side' }, make('tv-go tv-pc'), h('a', { class: 'tv-go2', href: `/g/${e.slug}/` }, '대회 내용 보기'), go(urlOf('people', e.slug), 'tv-lk', '이 대회에 같이 나갈 사람 찾기'), s.elig && [h('h3', {}, '누가 낼 수 있나요'), h('p', { class: 'tv-sub' }, kept(s.elig))])), bar(make('tv-go'))];
}

/** 역할마다 남은 자리 — 고른 차례 그대로, 다 찬 역할은 흐리게 */
const roleRows = (p: Post) => h('ul', { class: 'tv-rl' }, needsOf(p).map((n) => h('li', { class: n.remaining ? null : 'off' }, h('b', {}, n.role), h('span', {}, n.remaining ? `${n.remaining}명 남음` : '다 찼어요', n.remaining > 0 && n.remaining < n.slots && h('small', {}, `${n.slots}명 중`)))));
const factRows = (s: HubState, p: Post, role = false) => facts([role && !many(p) && ['역할', p.role], many(p) ? ['역할', roleRows(p)] : ['자리', `${leftOf(p)}명 남음`, `모두 ${needsOf(p)[0]!.slots}명 모집`], ['만나는 곳', p.region], p.meeting && ['시간', p.meeting], p.experience && ['경험', p.experience], ['모집 마감', day(p.until, s), left(p.until, s)]]);
const roleOf = (r: Req) => r.needFields?.join(', ') || '';
const cancelText = (r: Req) => !r.postId ? '제안 취소' : r.invitation ? '초대 취소' : '지원 취소';
const answer = (r: Req, cls: string, text = '내 팀에서 답하기') => h('a', {class:cls, href:urlOf('mine'), 'data-go':true, 'data-target':r.id}, text);
function notice(s: HubState, r: Req) {
  const incoming = s.inbox.includes(r), role = roleOf(r), name = r.peer.nickname;
  if (r.state === 'expired') return r.postId && role ? `${role} 자리가 다 찼어요` : '모집이 끝났어요';
  if (r.state === 'accepted') return role ? `${role} 역할로 합류했어요` : '함께해요';
  if (!r.postId) return r.state === 'declined' ? '제안을 거절했어요' : incoming ? `${role} 역할로 제안받았어요` : `${name}님에게 ${role} 역할을 제안했어요. 답을 기다려요`;
  if (r.state === 'declined') return r.invitation ? `${incoming ? '' : name+'님이 '}${role} 초대를 거절했어요` : incoming ? `${role} 지원을 거절했어요` : '이번에는 함께하지 못해요';
  if (r.invitation) return incoming ? `${role} 역할로 초대받았어요` : `${name}님을 ${role} 역할로 초대했어요. 답을 기다려요`;
  return incoming ? `${name}님이 ${role} 역할로 지원했어요` : `${role} 역할로 지원했어요. 모집자의 답을 기다려요`;
}
function related(s: HubState, p: Post) {
  return [...s.inbox,...s.outbox].filter(r => r.postId === p.id && (p.mine ? r.state === 'pending' : r.state === p.state && (!p.applied || roleOf(r) === p.applied)));
}
export const chatOf = (s: HubState, p: Post): string | undefined => [...s.outbox,...s.inbox].find((r) => r.postId === p.id && r.state === 'accepted' && r.listingSlug === p.slug && r.peer.chatUrl)?.peer.chatUrl;
const chatLink = (url: string, cls: string, text = '오픈채팅 열기') => h('a', { class: cls, href: url, target: '_blank', rel: 'noopener noreferrer' }, text);
function act(s: HubState, p: Post, cls: string): Node_ {
  const rows = related(s,p), r = rows[0];
  if (p.mine) {
    const received = rows.find(x => s.inbox.includes(x) && !x.invitation);
    return received ? answer(received,cls) : go(urlOf('mine'),cls,'내 모집 보기');
  }
  if (p.state === 'accepted') { const c = chatOf(s, p); return c ? chatLink(c, cls) : go(urlOf('mine'), cls, '내 팀에서 보기'); }
  if (p.state === 'expired' && p.applied && leftOf(p)) return btn(cls, { join: p.id }, '다른 역할로 지원하기');
  if (p.state === 'pending' && rows.length === 1) return answer(r,cls,s.inbox.includes(r) ? '내 팀에서 답하기' : '내 팀에서 지원 취소');
  if (p.state === 'declined' || !leftOf(p)) return h('button',{class:cls,disabled:true},p.state === 'declined' ? '지난 요청' : '모집 마감');
  if (p.state) return go(urlOf('mine'),cls,'내 팀에서 보기');
  const o = openNeeds(p);
  return btn(cls, { join: p.id }, o.length > 1 ? '지원하기' : `${o[0]!.role} 역할로 지원하기`);
}
const star = (s: HubState, p: Post) => btn('tv-go2', { star: p.id, 'aria-pressed': s.stars.has(p.id) ? 'true' : 'false' }, s.stars.has(p.id) ? '관심 팀에서 빼기' : '관심 팀에 담기');
const AFTER = '지원하면 상대에게 닉네임과 분야가 보여요. 수락하면 두 사람에게만 오픈채팅 주소가 열려요.';
export function postView(s: HubState): Node_ {
  const p = s.board?.posts.find((x) => x.id === s.route.p), e = p && eventOf(s, p.slug);
  if (!p) return lost('모집이 끝났어요', '글이 지워졌거나 모집이 끝난 팀이에요.');
  if (!leftOf(p) && !p.mine && !p.state) {
    const others = teamsOf(s, p.slug);
    return [back(), h('div', { class: 'tv-co' }, h('div', {}, e && panel(s, e, 'p'), title('모집이 끝났어요'), h('p', { class: 'tv-sub' }, '정원이 찼거나 모집 마감일이 지났어요.'), others.length > 0 && [h('h2', { class: 'tv-up' }, '이 대회의 다른 팀'), h('div', { class: 'tv-teams' }, others.map((x) => teamCard(s, x, false)))]), h('div', { class: 'tv-side' }, e ? go(urlOf('new', e.slug), 'tv-go', '이 대회로 팀원 모집하기') : go(urlOf('home'), 'tv-go', '모집 중인 팀 보기')))];
  }
  const free = !p.mine && !p.state;
  const rows = related(s,p);
  return [back(), h('div', { class: 'tv-co' }, h('div', {}, e && panel(s, e, 'p'), title(!leftOf(p) ? (many(p) ? '모집이 끝났어요' : `${p.role} 모집이 끝났어요`) : openNeeds(p).length > 1 ? `팀원 ${leftOf(p)}명을 찾고 있어요` : `${openNeeds(p)[0]!.role} ${leftOf(p)}명을 찾고 있어요`, 'tv-h2'), rows.length === 1 && h('p',{class:'tv-sub'},notice(s,rows[0])), factRows(s, p), h('div', { class: 'tv-lks' }, e && go(urlOf('contest', p.slug), 'tv-lk', '이 대회의 다른 팀 보기'), e && h('a', { class: 'tv-lk', href: `/g/${p.slug}/` }, '대회 내용 보기'))),
    h('div', { class: 'tv-side' }, h('div', { class: 'tv-pc' }, act(s, p, 'tv-go')), !p.mine && star(s, p), free && h('p', { class: 'tv-small' }, AFTER))), bar(act(s, p, 'tv-go'))];
}

/** 프로필 넷 — 쓰기 맨 끝과 지원 창이 같이 쓴다 */
const profileFields = (d: Draft, pr: Problems) => [
  h('div', { class: 'tv-f' }, h('h3', {}, '닉네임'), h('input', { class: 'tv-in', 'data-n': 'nick', 'aria-label': '닉네임', maxlength: TEAM_LIMITS.nicknameMax, value: d.nick, placeholder: '예: 새벽기획자', autocomplete: 'off' }), err(pr.nick, 'nick')),
  h('div', { class: 'tv-f' }, h('h3', {}, '내가 잘하는 일'), select('field', TEAM_FIELDS, '하나 고르기', d.field, '내가 잘하는 일'), err(pr.field, 'field')),
  h('div', { class: 'tv-f' }, h('h3', {}, '카카오톡 오픈채팅 주소'), h('input', { class: 'tv-in', type: 'url', inputmode: 'url', 'data-n': 'chat', 'aria-label': '카카오톡 오픈채팅 주소', value: d.chat, placeholder: 'https://open.kakao.com/o/…', autocomplete: 'off' }), h('p', { class: 'tv-small' }, '서로 수락한 두 사람만 볼 수 있어요.'), err(pr.chat, 'chat')),
  h('label', { class: 'tv-ck' }, h('input', { type: 'checkbox', 'data-n': 'consent', checked: d.consent }), h('span', {}, '닉네임, 분야, 오픈채팅 주소를 팀원 찾기에 쓰는 데 동의해요', h('small', {}, '지워 달라고 하면 바로 지워요.'))), err(pr.consent, 'consent')];
export const SEARCH_ROWS = 8;
/** 쓰기의 공고 찾기 결과 — 칸을 칠 때 이 부분만 바꾼다 */
export function searchRows(s: HubState): Node_ {
  const q = s.draft.q.trim(), live = [...s.events.values()].filter((e) => isLive(e, s));
  const hit = q ? pickOrder(live.filter((e) => matchesQuery(e.name, q, e.org)), s.today) : picksOf(s);
  if (!hit.length) return h('p', { class: 'tv-sub tv-none' }, '맞는 공고가 없어요. 낱말을 줄여 보세요.');
  return [hit.slice(0, SEARCH_ROWS).map((e) => btn('tv-li', { setg: e.slug }, h('span', {}, h('b', {}, keptName(e.name)), h('small', {}, e.org)), h('em', {}, due(e.deadline, s)))), q && hit.length > SEARCH_ROWS ? h('p', { class: 'tv-small' }, `${hit.length - SEARCH_ROWS}개 더 있어요. 이름을 조금 더 적어 보세요.`) : null];
}
export function previewBox(s: HubState): Node_ {
  const d = s.draft, e = eventOf(s, d.g);
  return h('div', { class: `tv-pv${e ? '' : ' no'}`, style: e ? color(e) : null }, h('p', {}, e ? keptName(e.name) : '고르는 대로 여기에 보여요'), h('b', { class: d.needs.length > 3 ? 'l' : null }, d.needs.length ? pieces(d.needs.map((n) => `${n.role} ${n.slots}명`)) : '어떤 사람 1명'), h('p', {}, [d.region, d.meeting, d.experience].filter(Boolean).join(', ')), h('p', {}, d.until ? [day(d.until, s), '까지 모집'] : '모집 마감일'));
}
/** 고른 역할마다 한 줄 — 역할을 다시 누르면 빠진다 */
function needRows(d: Draft): Node_ {
  const sum = d.needs.reduce((n, x) => n + x.slots, 0);
  return d.needs.length > 0 && h('div', { class: 'tv-nd' }, d.needs.map((n) => h('div', { class: 'tv-nr' }, h('b', {}, n.role), h('div', { class: 'tv-stp' }, btn('', { slot: '-1', role: n.role, 'aria-label': `${n.role} 줄이기`, disabled: n.slots < 2 }, '−'), h('b', { 'aria-live': 'polite' }, `${n.slots}명`), btn('', { slot: '1', role: n.role, 'aria-label': `${n.role} 늘리기`, disabled: sum >= TEAM_MAX }, '+')))),
    (d.needs.length > 1 || sum >= TEAM_MAX) && h('p', { class: 'tv-sum' }, `모두 ${sum}명`, sum >= TEAM_MAX && h('small', {}, `한 글에 ${TEAM_MAX}명까지 모집할 수 있어요`)));
}
export function newView(s: HubState): Node_ {
  const d = s.draft, pr = s.problems, e = eventOf(s, d.g), b = s.board!, me = b.registered;
  const f = (head: string, opt: boolean, ...c: Node_[]) => h('div', { class: 'tv-f' }, h('h3', {}, head, opt && h('small', {}, '안 골라도 돼요')), ...c);
  const send = (cls: string) => btn(cls, { submit: true, disabled: s.busy }, s.busy ? '올리는 중' : '모집 글 올리기');
  return [back(), h('div', { class: 'tv-co' }, h('div', {}, title('팀원 모집하기'),
    f('어느 대회에 나가나요', false, e ? h('div', { class: 'tv-pkd', style: color(e) }, h('span', {}, h('b', {}, keptName(e.name)), h('small', {}, due(e.deadline, s))), btn('', { ung: true }, '바꾸기')) : [h('input', { class: 'tv-in', type: 'search', 'data-n': 'q', value: d.q, placeholder: '공고 이름이나 주최로 찾기', 'aria-label': '공고 찾기', autocomplete: 'off' }), h('div', { id: 'tv-found' }, searchRows(s))], err(pr.g, 'g')),
    f('어떤 사람이 몇 명 필요한가요', false, chips('role', b.roles, d.needs.map((n) => n.role), '', d.needs.reduce((n, x) => n + x.slots, 0) >= TEAM_MAX), needRows(d), err(pr.role, 'role')),
    f('어디서 만나나요', false, select('region', b.regions, '고르기', d.region, '만나는 곳'), err(pr.region, 'region')),
    f('언제까지 모집하나요', false, h('label', { class: `tv-in tv-date${e ? '' : ' off'}` }, h('span', {}, d.until ? dayText(d.until, s.today) : e ? '날짜 고르기' : '공고를 먼저 골라 주세요'), h('input', { type: 'date', 'data-n': 'until', 'aria-label': '모집 마감일', min: s.today, max: e?.deadline ?? null, value: d.until, disabled: !e })), e?.deadline && h('p', { class: 'tv-small' }, '이 공고의 접수 마감 ', day(e.deadline, s), '까지 정할 수 있어요.'), err(pr.until, 'until')),
    b.meetings?.length ? f('만나는 시간', true, chips('meeting', b.meetings, [d.meeting])) : null, b.experiences?.length ? f('경험', true, chips('experience', b.experiences, [d.experience])) : null,
    !me && h('div', { class: 'tv-me' }, h('h2', {}, '나를 알려 주세요'), h('p', { class: 'tv-sub' }, '처음 한 번만 적어요.'), profileFields(d, pr)),
    h('label', { class: 'tv-ck tv-pub' }, h('input', { type: 'checkbox', 'data-n': 'publish', checked: d.publish }), h('span', {}, '공고 이름, 역할, 지역, 인원, 마감일과 고른 조건을 모집 목록에 공개할게요')), err(pr.publish, 'publish')),
  h('div', { class: 'tv-side tv-pc' }, h('div', { id: 'tv-prev' }, previewBox(s)), err(s.fail), send('tv-go'))), bar(err(s.fail), send('tv-go'))];
}
export function doneView(s: HubState): Node_ {
  const p = s.done!, e = eventOf(s, p.slug);
  return h('div', { class: 'tv-nar' }, title('모집 글을 올렸어요'), h('p', { class: 'tv-sub' }, '지원이 오면 내 팀에서 수락하거나 거절해요.'), h('div', { class: 'tv-box' }, h('h3', {}, keptName(e?.name ?? '')), factRows(s, p, true)), h('div', { class: 'tv-two' }, btn('tv-go', { copy: p.slug }, '주소 복사해서 알리기'), go(urlOf('mine'), 'tv-go2', '내 팀 보기')));
}

const dots = (p: Peer) => btn('tv-dots', { dots: p.id, nick: p.nickname, 'aria-label': `${p.nickname} 차단과 신고` }, h('i'), h('i'), h('i'));
const about = (p: Peer) => [(p.publicPrefs ?? []).length > 0 && h('p', {}, p.publicPrefs!.join(', ')), (p.awards ?? []).map((a) => h('p', {}, `${a.title}, ${a.field}`, h('small', {}, '직접 적음'))), p.bio && h('p', {}, p.bio)];
const per = (head: Node_, lines: Node_, acts: Node_, id?: string) => h('div', { class: 'tv-per' }, h('div', {}, h('b', id ? {'data-request':id,tabindex:-1} : {}, head), lines), h('div', { class: 'bt' }, acts));
function candidateAction(s: HubState,c: Cand): Node_ {
  const all = [...s.inbox,...s.outbox].filter(r => r.peer.id === c.id && r.state !== 'expired');
  const matches = all.filter(r => c.requestId ? r.id === c.requestId : !s.route.g || r.listingSlug === s.route.g);
  if (matches.length === 1) {
    const r = matches[0];
    if (r.state === 'pending') return s.inbox.includes(r) ? answer(r,'tv-go2 sm') : btn('tv-go2 sm',{cancel:r.id},cancelText(r));
    if (r.state === 'accepted' && r.peer.chatUrl) return chatLink(r.peer.chatUrl,'tv-go sm');
    return h('p',{},notice(s,r));
  }
  return c.requestState || matches.length ? go(urlOf('mine'),'tv-go2 sm','내 팀에서 보기') : btn('tv-go sm',{ask:c.id,nick:c.nickname},'함께하자고 하기');
}
export function peopleView(s: HubState): Node_ {
  const q = s.people, e = eventOf(s, s.route.g), one = q.roles.join(', ');
  const list = !s.board?.registered ? empty('내 프로필이 있어야 볼 수 있어요', '상대도 내가 누구인지 봐야 답할 수 있어서예요.', h('a', { class: 'tv-go', href: `/team/me/?${s.route.g ? `g=${s.route.g}&` : ''}to=need` }, '프로필 만들기'))
    : q.status === 'load' ? h('div', { class: 'tv-sks', 'aria-label': '불러오는 중' }, [1, 2, 3].map(() => h('div', { class: 'tv-sk' })))
    : q.status === 'err' ? empty('사람을 불러오지 못했어요', q.error, btn('tv-go2', { repeople: true }, '다시 불러오기'))
    : !q.rows.length ? empty(`아직 ${one} 분야로 올린 사람이 없어요`, '모집 글을 올려 두면 지원을 받을 수 있어요.', go(urlOf('new', e?.slug), 'tv-go', '팀원 모집하기'))
    : h('div', { class: 'tv-list' }, q.rows.map((c) => per(c.nickname, [h('p', {}, c.fields.join(', ')), about(c)], [candidateAction(s,c), dots(c)])));
  return [tabs(s), title('어떤 사람을 찾나요'), h('p', { class: 'tv-sub' }, '팀원 찾기에 프로필을 올린 사람에게 먼저 함께하자고 물어볼 수 있어요.'), e && h('p', { class: 'tv-for' }, h('i', { style: color(e) }), h('span', {}, keptName(e.name))), chips('people', s.board?.roles ?? TEAM_FIELDS, q.roles, 'tv-ppl'), list];
}

export function mineView(s: HubState): Node_ {
  const posts = s.board?.posts ?? [], mine = posts.filter((p) => p.mine), saved = posts.filter((p) => s.stars.has(p.id) && !p.mine);
  const lead = [...s.inbox.filter(r => !r.invitation), ...s.outbox.filter(r => r.invitation)];
  const members = [...s.outbox.filter(r => !r.invitation), ...s.inbox.filter(r => r.invitation)];
  const sizes = boardTeamSizes(posts.map(p => ({...p, slots:p.filled ?? needsOf(p).reduce((a,n) => a+n.slots,0), remaining:p.filled == null ? leftOf(p) : 0})));
  const teams = teamRosters(lead, members, s.me, sizes), inRows = listedRequests(s.inbox, teams), outRows = listedRequests(s.outbox, teams);
  const wait = inRows.filter((r) => r.state === 'pending'), solo = [...inRows, ...outRows].filter((r) => r.state === 'accepted'), sent = outRows.filter((r) => r.state === 'pending');
  const where = (r: Req) => (r.listingSlug ? [', ', keptName(nameOf(s, r.listingSlug, r.listingName))] : null);
  const need = (r: Req) => (r.needFields ?? []).join(', ');
  const seat = (r: Req) => { const p = mine.find((x) => (r.postId ? x.id === r.postId : x.slug === r.listingSlug) && many(x)), n = p && needsOf(p).find((x) => x.role === need(r)); return n ? `, ${n.remaining}명 남음` : ''; };
  const joined = (slug: string, id: string) => { const r = lead.find((x) => x.state === 'accepted' && x.listingSlug === slug && x.peer.id === id); return r && need(r) ? ` ${need(r)} 역할` : ''; };
  const sec = (head: string, rows: Node_[], note?: string) => rows.length > 0 && h('section', { class: 'tv-ms' }, h('h2', {}, head), rows, note && h('p', { class: 'tv-small' }, note));
  const closed = (p: Post) => h('span', { class: 'tv-small' }, leftOf(p) ? '' : '모집을 마쳤어요');
  const post = (p: Post, a: Node_) => per(keptName(nameOf(s, p.slug)), [h('p', {}, leftOf(p) ? [pieces(openNeeds(p).map((n) => `${n.role} ${n.remaining}명`)), ` 남음, ${p.region}, `, due(p.until, s)] : [pieces(needsOf(p).map((n) => `${n.role} ${n.slots}명`)), ` 모집, ${p.region}`]), leftOf(p) > 0 && openNeeds(p).length < needsOf(p).length && h('p', {}, `다 찬 역할 ${needsOf(p).filter((n) => !n.remaining).map((n) => n.role).join(', ')}`)], a);
  const membership = (slug:string) => {
    const r = members.find(x => x.listingSlug === slug && x.state === 'accepted');
    return r ? notice(s,r) : '합류했어요';
  };
  const body = [
    sec('내가 답할 요청', wait.map((r) => per(r.peer.nickname, [h('p', {}, notice(s,r), seat(r), where(r)), h('p', {}, `잘하는 일 ${r.peer.fields.join(', ')}`), about(r.peer), r.ideaLine && h('p', {}, `아이디어: ${r.ideaLine}`)], [btn('tv-go sm', { acc: r.id }, '수락하기'), btn('tv-go2 sm', { dec: r.id }, '거절'), dots(r.peer)],r.id))),
    sec('함께하는 사람', [...teams.map((t) => { const L = rosterLines(t); return h('div', { class: 'tv-team', tabindex:-1, 'data-team':t.slug }, h('a', { class: 'nm', href: `/g/${t.slug}/` }, keptName(t.name)), h('p', {}, `나까지 ${t.size}명, ${t.lead ? '내가 모집했어요' : membership(t.slug)}`), t.members.map((m) => h('div', { class: 'mb' }, h('span', {}, h('b', {}, m.nickname), joined(t.slug, m.id) || (m.fields.length ? ` ${m.fields.join(', ')}` : ''), m.role === 'lead' ? ', 모집한 사람' : ''), dots(m as Peer))), h('p', { class: 'tv-small' }, L.note), h('div', { class: 'bt' }, t.room.chatUrl && chatLink(t.room.chatUrl, 'tv-go sm', '오픈채팅 열기'), btn('tv-go2 sm', { card: t.slug }, '지금까지 정한 것 정리'))); }),
      ...solo.map((r) => per(r.peer.nickname, h('p', {}, notice(s,r), where(r)), [r.peer.chatUrl && chatLink(r.peer.chatUrl, 'tv-go sm'), btn('tv-go2 sm', { card: '' }, '지금까지 정한 것 정리'), dots(r.peer)],r.id))]),
    sec('내가 올린 모집', mine.map((p) => post(p, leftOf(p) ? [go(urlOf('post', p.id), 'tv-go2 sm', '모집 글 보기'), btn('tv-go2 sm', { close: p.id }, '모집 마치기')] : closed(p)))),
    sec('보낸 요청', sent.map(r => per(r.peer.nickname,h('p',{},notice(s,r),where(r)),btn('tv-go2 sm',{cancel:r.id},cancelText(r)),r.id))),
    sec('관심 팀', saved.map((p) => post(p, [p.remaining > 0 && go(urlOf('post', p.id), 'tv-go2 sm', '모집 글 보기'), btn('tv-go2 sm', { star: p.id, 'aria-label': `${nameOf(s, p.slug)} 관심 팀에서 빼기` }, '빼기')])), '이 기기에만 저장돼요.'),
    sec('지난 요청', [...inRows,...outRows].filter(r => r.state === 'declined' || r.state === 'expired').map(r => per(r.peer.nickname,h('p',{},notice(s,r),where(r)),dots(r.peer),r.id))),
  ];
  const none = !body.some(Boolean);
  return [tabs(s), h('div', { class: 'tv-mine' }, h('div', {}, h('h1', { tabindex: -1, class: none ? null : 'tv-vh' }, none ? '아직 지원하거나 모집한 팀이 없어요' : '내 팀'), none ? [h('p', { class: 'tv-sub' }, '받은 지원과 답을 여기서 봐요.'), go(urlOf('home'), 'tv-go tv-lone', '모집 중인 팀 보기')] : body),
    h('div', { class: 'tv-side' }, s.me ? [h('h2', {}, '내 프로필'), facts([['닉네임', s.me.nickname], ['분야', s.me.fields.join(', ')], ['오픈채팅', s.me.chatUrl ? '등록함' : '아직 없음']]), h('a', { class: 'tv-go2', href: '/team/me/?to=reqs' }, '고치거나 지우기')] : [h('h2', {}, '프로필이 아직 없어요'), h('p', { class: 'tv-sub' }, '처음 지원하거나 모집할 때 한 번만 적어요.'), h('a', { class: 'tv-go2', href: '/team/me/?to=reqs' }, '프로필 만들기')]))];
}

const waitView = () => h('div', { class: 'tv-load', 'aria-label': '불러오는 중', role: 'status' }, title('팀원 찾기'), h('div', { class: 'tv-teams' }, [1, 2, 3, 4, 5, 6].map(() => h('div', { class: 'tv-sk' }))));
const errView = (s: HubState) => h('div', { class: 'tv-emp', role: 'alert' }, title('모집 글을 불러오지 못했어요'), h('p', { class: 'tv-sub' }, s.error || '인터넷 연결을 확인하고 다시 불러와 주세요.', ' 쓰던 글은 그대로 있어요.'), btn('tv-go', { retry: true }, '다시 불러오기'));
export function view(s: HubState): Node_ {
  if (s.status === 'err') return errView(s);
  if (s.syncing && ['mine','people','post'].includes(s.route.v)) return waitView();
  if (s.status === 'load') return s.route.v === 'home' && s.events.size ? homeView(s) : waitView();
  switch (s.route.v) {
    case 'contest': return contestView(s);
    case 'post': return postView(s);
    case 'new': return newView(s);
    case 'done': return doneView(s);
    case 'people': return peopleView(s);
    case 'mine': return mineView(s);
    default: return homeView(s);
  }
}

export type Sheet = { k: 'join'; post: Post } | { k: 'more' } | { k: 'close'; id: string } | { k: 'dots' | 'block' | 'report'; id: string; nick: string } | { k: 'card'; text: string };
export function sheetView(s: HubState, x: Sheet): Node_ {
  const off = btn('tv-go2', { x: true }, '닫기'), head = (t: Node_) => h('h2', { id: 'tv-sh', tabindex: -1 }, t);
  if (x.k === 'join') {
    const p = x.post;
    const o = openNeeds(p);
    return [head(o.length > 1 ? '어느 역할로 지원할까요' : `${o[0]?.role ?? p.role} 역할로 지원할게요`), h('p', { class: 'tv-sub' }, keptName(nameOf(s, p.slug))),
      o.length > 1 && h('div', { class: 'tv-f' }, h('div', { class: 'tv-chips', role: 'group', 'aria-label': '지원할 역할' }, o.map((n) => btn('tv-ch', { pick: 'joinRole', val: n.role, 'aria-pressed': s.draft.joinRole === n.role ? 'true' : 'false' }, `${n.role} ${n.remaining}명`))), err(s.problems.role, 'role')),
      s.me ? facts([['닉네임', s.me.nickname], ['내 분야', s.me.fields.join(', ')]]) : profileFields(s.draft, s.problems), h('p', { class: 'tv-small' }, AFTER), err(s.fail), btn('tv-go', { send: p.id, disabled: s.busy }, s.busy ? '보내는 중' : '지원 보내기'), off];
  }
  if (x.k === 'more') {
    const b = s.board!, n = filterTeams(openPosts(b), s.filter).length, f = (t: string, c: Node_) => h('div', { class: 'tv-f' }, h('h3', {}, t), c);
    return [head('조건'), f('만나는 곳', select('f.region', b.regions, '어디든', s.filter.region, '만나는 곳')), f('시간', select('f.meeting', b.meetings ?? [], '언제든', s.filter.meeting, '시간')), f('경험', select('f.experience', b.experiences ?? [], '상관없음', s.filter.experience, '경험')), btn('tv-go', { x: true }, `${n}팀 보기`), btn('tv-go2', { clear: true }, '조건 지우기')];
  }
  if (x.k === 'close') return [head('모집을 마칠까요'), h('p', { class: 'tv-sub' }, '답을 기다리던 지원은 끝난 것으로 바뀌어요.'), btn('tv-go', { doclose: x.id }, '모집 마치기'), off];
  if (x.k === 'card') return [head('지금까지 정한 것 정리'), h('p', { class: 'tv-sub' }, '역할과 마감, 준비 틀 주소를 한 장으로 모았어요. 연락처는 들어 있지 않아요.'), h('pre', { class: 'tv-pre', tabindex: 0 }, x.text), btn('tv-go', { docopy: true }, '복사하기'), btn('tv-go2', { share: true }, '다른 앱으로 보내기'), off];
  if (x.k === 'block') return [head(`${x.nick}님을 차단할까요`), h('p', { class: 'tv-sub' }, '서로 목록에서 보이지 않고, 오간 지원도 사라져요. 되돌릴 수 없어요.'), btn('tv-go tv-no', { doblock: x.id, nick: x.nick }, '차단하기'), off];
  if (x.k === 'report') return [head(`${x.nick}님을 신고하는 까닭`), REPORT_REASONS.map((r) => btn('tv-go2', { doreport: x.id, why: r }, r)), off];
  return [head(`${x.nick}님`), h('p', { class: 'tv-sub' }, '신고가 3건 모이면 모두에게 숨겨요.'), btn('tv-go2', { toblock: x.id, nick: x.nick }, '차단하기'), btn('tv-go2', { toreport: x.id, nick: x.nick }, '신고하기'), off];
}
