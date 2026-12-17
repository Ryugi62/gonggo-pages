// 우리 팀 묶음(12/17 친구 셋) — 웹 요청함 맨 위 렌더러. DOM 라이브러리 없이 최소 가짜 문서로 확인한다.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderTeamRoster } from '../src/application/teamRoster.ts';

class El {
  tag: string; children: El[] = []; className = ''; textContent = ''; id = ''; href = ''; target = ''; rel = '';
  dataset: Record<string, string> = {}; attrs: Record<string, string> = {};
  constructor(tag: string) { this.tag = tag; }
  append(...n: (El | string)[]) { for (const x of n) this.children.push(typeof x === 'string' ? Object.assign(new El('#text'), { textContent: x }) : x); }
  replaceChildren() { this.children = []; }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  all(): El[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return this.textContent + this.children.map((c) => c.text()).join(' '); }
}
let head: El;
beforeEach(() => {
  head = new El('head');
  vi.stubGlobal('document', { createElement: (t: string) => new El(t), getElementById: (id: string) => head.all().find((e) => e.id === id) ?? null, head });
});
const peer = (id: string, nickname: string, chatUrl?: string) => ({ id, nickname, fields: ['개발'], ...(chatUrl ? { chatUrl } : {}) });
const req = (id: string, slug: string, p: any, state = 'accepted') => ({ id, state, listingSlug: slug, listingName: 'X 해커톤', peer: p });
(El.prototype as any).onclick = null;

describe('우리 팀 묶음(웹)', () => {
  it('모집자: 공고 링크·나 포함 3명·주 버튼 「내 오픈채팅 방 열기」 하나(내 방)·팀원 줄은 보조 「1:1 방」, 닉네임은 글자 그대로', () => {
    const host = new El('div');
    const n = renderTeamRoster(host as any, [req('r1', 'x', peer('p1', '<b>B</b>', 'https://open.kakao.com/o/b')), req('r2', 'x', peer('p2', 'C', 'https://open.kakao.com/o/c'))], [], { me: { chatUrl: 'https://open.kakao.com/o/a' } });
    expect(n.teams).toBe(1);
    expect(n.moved).toEqual(new Set(['r1', 'r2']));
    const els = host.all();
    expect(els.find((e) => e.dataset.teamRoster === 'x')).toBeTruthy();
    expect(els.find((e) => e.className === 'gk-roster-l')?.href).toBe('/g/x/');
    expect(host.text()).toContain('나 포함 3명');
    const rooms = els.filter((e) => 'rosterRoom' in e.dataset);
    expect(rooms.map((e) => [e.href, e.textContent])).toEqual([['https://open.kakao.com/o/a', '내 오픈채팅 방 열기']]);
    expect(els.filter((e) => 'rosterChat' in e.dataset).length).toBe(0);
    expect(host.text()).not.toContain('우리 팀  1');
    expect(els.some((e) => e.textContent === '<b>B</b>')).toBe(true);
    expect(head.children.filter((e) => e.id === 'gk-roster-css').length).toBe(1);
  });
  it('정리 버튼을 넘기면 팀 카드에 「지금까지 정한 것 정리」 보조 버튼', () => {
    const host = new El('div'); let hit = 0;
    let got = '';
    renderTeamRoster(host as any, [], [req('r9', 'x', peer('pa', 'A', 'https://open.kakao.com/o/a'))], { summary: (slug) => { hit++; got = slug; }, sizes: new Map([['x', 3]]) });
    const b = host.all().find((e) => e.tag === 'button');
    expect(b?.textContent).toBe('지금까지 정한 것 정리');
    (b as any).onclick(); expect(hit).toBe(1); expect(got).toBe('x');
    expect(host.text()).toContain('나 포함 3명 · 지원해서 함께해요');
    expect(host.text()).toContain('다른 팀원 1명도 A 방으로 와요');
    expect(host.all().find((e) => 'rosterRoom' in e.dataset)?.textContent).toBe('A 방에 들어가기');
  });
  it('결정할 요청이 있으면 팀마다 접힌 한 줄(방 열기) — 명단·정리 버튼 없음', () => {
    const host = new El('div');
    renderTeamRoster(host as any, [req('r1', 'x', peer('p1', 'B', 'https://open.kakao.com/o/b'))], [], { me: { chatUrl: 'https://open.kakao.com/o/a' }, compact: true, summary: () => {} });
    const els = host.all();
    const row = els.find((e) => e.className === 'gk-roster-row');
    expect(row?.href).toBe('https://open.kakao.com/o/a');
    expect(host.text()).toContain('X 해커톤 · 나 포함 2명');
    expect(els.some((e) => e.className === 'gk-roster-ps' || e.tag === 'button')).toBe(false);
  });
  it('TeamHub: 받은 요청 중 대기가 있으면 접는다, 지원자 인원은 게시판 숫자', () => {
    const s = readFileSync('src/components/TeamHub.astro', 'utf8');
    expect(s).toMatch(/compact: i\.data\.requests\.some\(\(r\) => r\.state === 'pending'\)/);
    expect(s).toMatch(/boardTeamSizes\(/);
    expect(s).toMatch(/summary: \(slug\) => openCard\(slug\)/);
    expect(s).toMatch(/if \(roster\.compact\) \$\('out-h'\)\.before\(\$\('roster'\)\); else \$\('in-h'\)\.before\(\$\('roster'\)\)/);
  });
  it('접힌 줄인데 방 주소가 없으면 「방 열기 ›」 없이 안내 글(검수 r8 막힘)', () => {
    const host = new El('div');
    renderTeamRoster(host as any, [req('r1', 'x', peer('p1', 'B'))], [], { compact: true });
    expect(host.text()).not.toContain('방 열기 ›');
    expect(host.all().some((e) => e.className === 'gk-roster-row gk-roster-row-off' && e.tag === 'div')).toBe(true);
    expect(host.text()).toContain('내 오픈채팅 주소를 프로필에 넣으면');
  });
  it('수락된 팀이 없으면 비우고 0', () => {
    const host = new El('div'); host.append(new El('p'));
    expect(renderTeamRoster(host as any, [req('r1', 'x', peer('p1', 'B'), 'pending')], []).teams).toBe(0);
    expect(host.children.length).toBe(0);
  });
  it('요청함: 우리 팀이 받은 요청보다 위, 팀으로 옮긴 요청은 목록에서 빼고 빈 구역은 숨긴다', () => {
    const s = readFileSync('src/components/TeamHub.astro', 'utf8');
    const panel = s.slice(s.indexOf('id="panel-reqs"'));
    expect(panel.indexOf('id="roster"')).toBeGreaterThan(0);
    expect(panel.indexOf('id="roster"')).toBeLessThan(panel.indexOf('받은 요청'));
    expect(s).toMatch(/renderTeamRoster\(\$\('roster'\), i\.data\.requests, o\.data\.requests/);
    expect(s).toMatch(/listedRequests\(i\.data\.requests/);
    expect(s).toMatch(/listedRequests\(o\.data\.requests/);
    expect(s).toMatch(/id="in-h"/); expect(s).toMatch(/id="out-h"/);
  });
});
