// 우리 팀 묶음(12/17 친구 셋) — core teamRosters를 웹 요청함 맨 위에 그린다. 사용자 글은 textContent로만(§51 화면 규칙).
import { teamRosters, TEAM_ROSTER_COPY, TEAM_ROSTER_CSS, type RosterRequest, type TeamRoster } from '@gonggokok/core/team-roster';
export { teamRosters };

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag); n.className = cls; if (text) n.textContent = text; return n;
};

/** host 안을 우리 팀 구역으로 바꾼다. 팀이 없으면 비운다. 그린 팀 수를 돌려준다. */
export function renderTeamRoster(host: HTMLElement, inbox: readonly RosterRequest[], outbox: readonly RosterRequest[], href: (slug: string) => string = (s) => `/g/${s}/`): number {
  const teams: TeamRoster[] = teamRosters(inbox, outbox);
  host.replaceChildren();
  if (!teams.length) return 0;
  if (!document.getElementById('gk-roster-css')) { const st = document.createElement('style'); st.id = 'gk-roster-css'; st.textContent = TEAM_ROSTER_CSS; document.head.append(st); }
  const C = TEAM_ROSTER_COPY;
  const sec = el('section', 'gk-roster'); sec.setAttribute('aria-labelledby', 'gk-roster-h');
  const h = el('h2', 'gk-roster-h', C.title + ' '); h.id = 'gk-roster-h'; h.append(el('span', '', String(teams.length)));
  const list = el('ul', 'gk-roster-list');
  const person = (nick: string, role: string, chat: string | null, me = false) => {
    const li = el('li', 'gk-roster-p' + (me ? ' gk-roster-me' : ''));
    const who = el('span', 'gk-roster-who'); who.append(el('b', '', nick), el('i', '', role));
    li.append(who);
    if (!me) {
      if (chat) { const a = el('a', 'gk-roster-chat', C.chat); a.href = chat; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dataset.rosterChat = ''; li.append(a); }
      else li.append(el('span', 'gk-roster-none', C.noChat));
    }
    return li;
  };
  for (const t of teams) {
    const li = el('li', 'gk-roster-team'); li.dataset.teamRoster = t.slug;
    const a = el('a', 'gk-roster-l', t.name); a.href = href(t.slug);
    const ps = el('ul', 'gk-roster-ps');
    ps.append(person(C.me, t.lead ? C.lead : C.member, null, true));
    for (const m of t.members) ps.append(person(m.nickname, (m.role === 'lead' ? C.lead : C.member) + (m.fields.length ? ' · ' + m.fields.join('·') : ''), m.chatUrl));
    li.append(a, el('span', 'gk-roster-n', `${C.size.replace('{n}', String(t.size))} · ${t.lead ? '내가 모집' : '지원해 합류'}`), ps, el('p', 'gk-roster-note', t.lead ? C.leadNote : C.memberNote));
    list.append(li);
  }
  sec.append(h, list); host.append(sec);
  return teams.length;
}
