// 우리 팀 묶음(12/17 친구 셋) — core teamRosters를 웹 요청함 맨 위에 그린다. 사용자 글은 textContent로만(§51 화면 규칙).
// 모이는 방은 하나(모집자 오픈채팅) — 카드 주 버튼 1개, 팀원 1:1 방은 보조(검수 r1~r3 12/17).
import { teamRosters, listedRequests, showRequestSection, rosterLines, TEAM_ROSTER_COPY, TEAM_ROSTER_CSS, type RosterRequest, type TeamRoster } from '@gonggokok/core/team-roster';
export { teamRosters, listedRequests, showRequestSection };

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag); n.className = cls; if (text) n.textContent = text; return n;
};
const ext = (a: HTMLAnchorElement, href: string) => { a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; };

export interface RosterOptions { me?: { chatUrl?: string | null } | null; href?: (slug: string) => string; summary?: () => void }

/** host 안을 우리 팀 구역으로 바꾼다. 팀 수와 팀으로 옮긴 요청 id를 돌려준다(요청 목록에서 뺄 것). */
export function renderTeamRoster(host: HTMLElement, inbox: readonly RosterRequest[], outbox: readonly RosterRequest[], opt: RosterOptions = {}): { teams: number; list: TeamRoster[]; moved: Set<string> } {
  const list: TeamRoster[] = teamRosters(inbox, outbox, opt.me ?? null);
  const href = opt.href ?? ((s: string) => `/g/${s}/`);
  host.replaceChildren();
  const moved = new Set(list.flatMap((t) => t.requestIds));
  if (!list.length) return { teams: 0, list, moved };
  if (!document.getElementById('gk-roster-css')) { const st = document.createElement('style'); st.id = 'gk-roster-css'; st.textContent = TEAM_ROSTER_CSS; document.head.append(st); }
  const C = TEAM_ROSTER_COPY;
  const sec = el('section', 'gk-roster'); sec.setAttribute('aria-labelledby', 'gk-roster-h');
  const h = el('h2', 'gk-roster-h', C.title + ' '); h.id = 'gk-roster-h'; h.append(el('span', '', String(list.length)));
  const ul = el('ul', 'gk-roster-list');
  for (const t of list) {
    const L = rosterLines(t);
    const li = el('li', 'gk-roster-team'); li.dataset.teamRoster = t.slug;
    const a = el('a', 'gk-roster-l', t.name); a.href = href(t.slug);
    const arrow = el('span', '', ' ›'); arrow.setAttribute('aria-hidden', 'true'); a.append(arrow);
    const ps = el('ul', 'gk-roster-ps');
    for (const m of t.members) {
      const p = el('li', 'gk-roster-p');
      const who = el('span', 'gk-roster-who'); who.append(el('b', '', m.nickname), el('i', '', (m.role === 'lead' ? C.lead : C.member) + (m.fields.length ? ' · ' + m.fields.join('·') : '')));
      p.append(who);
      if (t.lead && m.chatUrl) { const c = el('a', 'gk-roster-chat', C.oneToOne); ext(c, m.chatUrl); c.dataset.rosterChat = ''; p.append(c); }
      ps.append(p);
    }
    li.append(a, el('span', 'gk-roster-n', L.sub), ps, el('p', 'gk-roster-note', L.note));
    if (t.room.chatUrl) { const r = el('a', 'gk-roster-room', L.cta); ext(r, t.room.chatUrl); r.dataset.rosterRoom = ''; li.append(r); }
    if (opt.summary) { const b = el('button', 'tm-link gk-roster-sum', '지금까지 정한 것 정리'); b.type = 'button'; b.onclick = () => opt.summary!(); li.append(b); }
    ul.append(li);
  }
  sec.append(h, ul); host.append(sec);
  return { teams: list.length, list, moved };
}
