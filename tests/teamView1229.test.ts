import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { markRequestsSeen, seenRequests } from '../src/application/teamClient.ts';
import { toHtml } from '../src/application/viewNode.ts';
import { FIRST_ROWS, FIRST_TEAMS, sheetView, view, type HubState } from '../src/application/teamView.ts';
import { NO_FILTER, cleanUrl, isRecruiting, settled, draftFrom, draftToKeep, newDraft, pickEvent, postProblems, readRoute, type Post } from '../src/domain/teamHub.ts';
import type { TeamEvent } from '../src/domain/teamPick.ts';

const ev = (i: number): TeamEvent => ({ slug: `s${i}`, name: `시험 공모전 ${i}`, org: '주최', deadline: '2027-01-20', time: null, topic: i % 5, prize: null, pick: true });
const events = new Map(Array.from({ length: 30 }, (_, i) => [`s${i}`, ev(i)] as const));
const post = (i: number, x: Partial<Post> = {}): Post => ({ id: `b${String(i).padStart(12, '0')}`, slug: `s${i}`, role: '개발', region: '서울', slots: 2, remaining: 1, until: '2027-01-10', mine: false, state: null, ...x });
const st = (posts: Post[], x: Partial<HubState> = {}): HubState => ({ route: { v: 'home', g: null, p: null }, today: '2026-12-29', hm: '12:00', status: 'ok', error: '', events, board: { posts, registered: false, regions: ['온라인', '서울'], roles: ['기획', '개발'], meetings: ['주말'], experiences: ['처음도 환영'] }, me: null, inbox: [], outbox: [], stars: new Set(), filter: { ...NO_FILTER }, max: FIRST_ROWS, teamMax: FIRST_TEAMS, badge: 0, draft: newDraft(), problems: {}, busy: false, fail: '', done: null, people: { roles: [], status: 'none', rows: [], error: '' }, elig: '', depth: 0, ...x });
const html = (s: HubState) => toHtml(view(s));
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

describe('§125 주소', () => {
  it('board는 화면을 바꾸지 않고, 이미 나간 주소가 다 열린다', () => {
    for (const [q, h, v] of [['', '', 'home'], ['?board=1', '', 'home'], ['?g=s1', '', 'contest'], ['?board=1&g=s1', '', 'contest'], ['', '#reqs', 'mine'], ['?board=1', '#need', 'people'], ['?p=b000000000001', '', 'post']] as const) expect(readRoute(q, h).v).toBe(v);
    expect(cleanUrl('/team/', '?board=1&g=s1&saved=1', '#need')).toBe('/team/?g=s1#need');
    expect(readRoute('?g=<script>', '')).toEqual({ v: 'contest', g: null, p: null });
  });
});
describe('§125 첫 화면', () => {
  it('0개: 제목 하나 설명 하나, 고르는 칸 없음, 색 칸 넷과 줄 열', () => {
    const h = html(st([]));
    expect(count(h, /<h1/g)).toBe(1); expect(count(h, /<h2/g)).toBe(0);
    expect(h).toContain('아직 모집 중인 팀이 없어요. 대회를 고르면 첫 모집 글을 올릴 수 있어요.');
    expect(h).not.toContain('data-more='); expect(count(h, /class="tv-cd"/g)).toBe(4); expect(count(h, /class="tv-li"/g)).toBe(10);
  });
  it('여덟까지는 목록만, 아홉부터 역할과 조건, 여덟 팀과 더 보기', () => {
    const at = (n: number) => html(st(Array.from({ length: n }, (_, i) => post(i))));
    expect(at(8)).not.toContain('data-pick="f.role"'); expect(at(9)).toContain('data-pick="f.role"');
    expect(count(at(9), /class="tv-t1"/g)).toBe(8); expect(at(9)).toContain('모집 중인 팀 더 보기');
  });
  it('마감되거나 정원이 찬 팀은 목록에서 빠진다', () => expect(html(st([post(1, { remaining: 0 })]))).toContain('아직 모집 중인 팀이 없어요'));
});
describe('§125 모집 글과 지원', () => {
  const p = post(1), at = (x: Partial<Post>, s: Partial<HubState> = {}) => html(st([{ ...p, ...x }], { route: { v: 'post', g: null, p: p.id }, ...s }));
  it('지원하기, 지원한 뒤, 끝남', () => {
    expect(at({})).toContain('개발 역할로 지원하기'); expect(at({ state: 'pending' })).toContain('내 팀에서 보기'); expect(at({ state: 'pending' })).not.toContain('data-join');
    expect(at({ remaining: 0 })).toContain('모집이 끝났어요');
  });
  it('오픈채팅은 수락된 응답에 주소가 있을 때만, 새 창은 noopener', () => {
    const row = (state: string, chatUrl?: string) => ({ id: 'r1', postId:p.id, state, listingSlug: 's1', message: '모집', peer: { id: 'u1', nickname: '상대', fields: ['기획'], ...(chatUrl ? { chatUrl } : {}) } }) as never;
    expect(at({ state: 'pending' }, { outbox: [row('pending')] })).not.toContain('open.kakao.com');
    const h = at({ state: 'accepted' }, { outbox: [row('accepted', 'https://open.kakao.com/o/x')] });
    expect(h).toContain('href="https://open.kakao.com/o/x" target="_blank" rel="noopener noreferrer"');
  });
  it('차단은 한 번 더 묻고, 사용자가 쓴 글은 글자로만 나간다', () => {
    const h = toHtml(sheetView(st([]), { k: 'block', id: 'u1', nick: '<img src=x>' }));
    expect(h).toContain('차단할까요'); expect(h).toContain('되돌릴 수 없어요'); expect(h).not.toContain('<img'); expect(h).toContain('&lt;img');
  });
});
describe('§125 쓰기', () => {
  it('공고를 고르면 마감일이 따라오고 상시는 비운다', () => { expect(pickEvent(newDraft(), ev(1)).until).toBe('2027-01-20'); expect(pickEvent(newDraft(), { slug: 'x', deadline: null }).until).toBe(''); });
  it('빠진 칸마다 할 일, 프로필이 있으면 프로필은 안 묻는다', () => {
    expect(Object.keys(postProblems(newDraft(), '2026-12-29', null, false)).sort()).toEqual(['chat', 'consent', 'field', 'g', 'nick', 'publish', 'role']);
    expect(Object.keys(postProblems(newDraft(), '2026-12-29', null, true)).sort()).toEqual(['g', 'publish', 'role']);
    expect(postProblems({ ...newDraft(), g: 's1', needs: [{role:'개발',slots:1}], until: '2027-02-01', publish: true }, '2026-12-29', '2027-01-20', true)).toEqual({ until: '공고 마감일까지만 고를 수 있어요' });
  });
  it('AC-125-10 안내는 그 칸이 맞는 값이 된 순간 풀리고, 틀린 동안은 그대로다', () => {
    const ok = (k: Parameters<typeof settled>[0], x: object) => settled(k, { ...newDraft(), g: 's1', until: '2027-01-10', ...x }, '2026-12-29', '2027-01-20');
    expect(ok('nick', { nick: '시' })).toBe(false); expect(ok('nick', { nick: '시험' })).toBe(true);
    expect(ok('chat', { chat: 'https://open.kakao' })).toBe(false); expect(ok('chat', { chat: 'https://open.kakao.com/o/zz1' })).toBe(true);
    expect(ok('until', { until: '2027-02-01' })).toBe(false); expect(ok('until', {})).toBe(true);
    expect(ok('consent', { consent: true })).toBe(true); expect(ok('region', { region: '' })).toBe(false);
  });
  it('AC-125-11 만나는 곳을 비우면 그 칸 아래에 할 일이 나온다', () => {
    const d = { ...newDraft(), g: 's1', needs: [{role:'개발',slots:1}], region: '', until: '2027-01-10', publish: true }, problems = postProblems(d, '2026-12-29', '2027-01-20', true);
    expect(problems).toEqual({ region: '만나는 곳을 골라 주세요' });
    expect(html(st([], { route: { v: 'new', g: null, p: null }, draft: d, problems }))).toMatch(/data-n="region"[\s\S]*?<\/select><p class="tv-er" data-er="region">만나는 곳을 골라 주세요/);
  });
  it('AC-125-12 내가 모집 중인 대회만 가린다 (남의 글, 끝난 내 글은 아님)', () => {
    const b = st([post(1, { mine: true }), post(2), post(3, { mine: true, remaining: 0 })]).board;
    expect(['s1', 's2', 's3', 's4', null].map((g) => isRecruiting(b, g))).toEqual([true, false, false, false, false]);
  });
  it('AC-125-13 지원 창은 그 사이 목록에서 사라진 글이어도 그려진다', () => {
    expect(toHtml(sheetView(st([], { fail: '모집이 끝났어요' }), { k: 'join', post: post(1) }))).toContain('개발 역할로 지원할게요');
  });
  it('AC-125-14 맨 위로를 켜는 표시는 모집 중인 팀 화면에만', () => {
    const has = (route: HubState['route']) => toHtml(view(st([post(1)], { route }))).includes('tv-home');
    expect(has({ v: 'home', g: null, p: null })).toBe(true);
    for (const r of [{ v: 'contest', g: 's1', p: null }, { v: 'new', g: null, p: null }, { v: 'people', g: null, p: null }, { v: 'mine', g: null, p: null }] as const) expect(has(r), r.v).toBe(false);
  });
  it('오픈채팅 주소와 동의는 이 탭에도 남기지 않는다', () => {
    const k = draftToKeep({ ...newDraft(), nick: '나', chat: 'https://open.kakao.com/o/x', consent: true, publish: true });
    expect(k).not.toContain('open.kakao'); expect(draftFrom(k)).toMatchObject({ nick: '나', chat: '', consent: false, publish: false }); expect(draftFrom('{망가짐')).toEqual(newDraft());
  });
  it('프로필은 맨 끝에 묻고 연락처, 실명, 학교 칸은 없다', () => {
    const h = html(st([], { route: { v: 'new', g: null, p: null } }));
    expect(h.indexOf('어느 대회에 나가나요')).toBeLessThan(h.indexOf('나를 알려 주세요')); expect(h).not.toMatch(/type="(tel|email)"|실명|학교/); expect(h).toContain('어떤 사람 1명');
  });
});
it('§125 화면 스크립트는 글을 HTML로 끼우지 않는다', () => {
  for (const f of ['application/teamHub.ts', 'application/teamView.ts', 'application/viewNode.ts']) expect(readFileSync(`src/${f}`, 'utf8')).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML/);
});
it('§125 본 수락은 다시 세지 않는다, 망가진 기록은 새로 시작', () => {
  const data = new Map([['gk_team_seen', '{}']]);
  vi.stubGlobal('localStorage', { getItem: data.get.bind(data), setItem: data.set.bind(data) });
  try { expect(seenRequests()).toEqual([]); markRequestsSeen(['r0123456789ab']); expect(seenRequests()).toEqual(['r0123456789ab']); } finally { vi.unstubAllGlobals(); }
});

it.each([true,false])('받은 초대와 보낸 지원 차례 %s', invitation => {
  const p=post(1,{state:'pending',applied:'개발'});
  const req={id:'req1',postId:p.id,invitation,state:'pending',needFields:['개발'],listingSlug:p.slug,listingName:'시험',peer:{id:'peer',nickname:'별',fields:['개발']}} as HubState['inbox'][number];
  const s=st([p],{route:{v:'post',p:p.id,g:null},inbox:invitation?[req]:[],outbox:invitation?[]:[req]});
  expect(html(s)).toContain(invitation?'개발 역할로 초대받았어요':'모집자의 답을 기다려요');
  expect(html(s)).toContain(invitation?'내 팀에서 답하기':'내 팀에서 지원 취소');
  s.route.v='mine'; expect(html(s)).toContain(invitation?'내가 답할 요청':'지원 취소');
  req.state='declined'; expect(html(s)).toContain('지난 요청');
});
