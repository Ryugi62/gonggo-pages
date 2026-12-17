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

describe('우리 팀 묶음(웹)', () => {
  it('모집자: 공고 링크·나 포함 3명·오픈채팅 2개, 닉네임은 글자 그대로(HTML 해석 0)', () => {
    const host = new El('div');
    const n = renderTeamRoster(host as any, [req('r1', 'x', peer('p1', '<b>B</b>', 'https://open.kakao.com/o/b')), req('r2', 'x', peer('p2', 'C', 'https://open.kakao.com/o/c'))], []);
    expect(n).toBe(1);
    const els = host.all();
    expect(els.find((e) => e.dataset.teamRoster === 'x')).toBeTruthy();
    expect(els.find((e) => e.className === 'gk-roster-l')?.href).toBe('/g/x/');
    expect(host.text()).toContain('나 포함 3명');
    expect(els.filter((e) => 'rosterChat' in e.dataset).map((e) => e.href)).toEqual(['https://open.kakao.com/o/b', 'https://open.kakao.com/o/c']);
    expect(els.some((e) => e.textContent === '<b>B</b>')).toBe(true);
    expect(head.children.filter((e) => e.id === 'gk-roster-css').length).toBe(1);
  });
  it('수락된 팀이 없으면 비우고 0', () => {
    const host = new El('div'); host.append(new El('p'));
    expect(renderTeamRoster(host as any, [req('r1', 'x', peer('p1', 'B'), 'pending')], [])).toBe(0);
    expect(host.children.length).toBe(0);
  });
  it('요청함 패널에서 받은 요청보다 위에 자리, loadReqs가 그린다', () => {
    const s = readFileSync('src/components/TeamHub.astro', 'utf8');
    const panel = s.slice(s.indexOf('id="panel-reqs"'));
    expect(panel.indexOf('id="roster"')).toBeGreaterThan(0);
    expect(panel.indexOf('id="roster"')).toBeLessThan(panel.indexOf('받은 요청'));
    expect(s).toMatch(/renderTeamRoster\(\$\('roster'\), i\.data\.requests, o\.data\.requests\)/);
  });
});
