import { describe, it, expect } from 'vitest';
import { TEAM_FIELDS, TEAM_LIMITS, chatUrlOk, profileProblem, stateLabel, requestStateOnCard, apiMessage } from '../src/domain/teamForm.ts';
import { createTeamClient, newToken, type TeamIo } from '../src/application/teamClient.ts';

// SPEC §51 AC-250~ — 팀 매칭 화면의 순수 규칙(도메인)과 API 클라이언트(주입된 fetch·저장소)
describe('팀 도메인 규칙', () => {
  it('분야 8개, 성별·학교·연락처 칸 없음', () => {
    expect(TEAM_FIELDS).toEqual(['기획', '디자인', '개발', '영상', '마케팅', '발표', '데이터', '글쓰기']);
  });
  it('오픈채팅 링크는 open.kakao.com만', () => {
    expect(chatUrlOk('https://open.kakao.com/o/gAbC123')).toBe(true);
    for (const b of ['http://open.kakao.com/o/abc', 'https://open.kakao.com.evil.com/o/abc', 'https://evil.com/o/abc', '', 'https://open.kakao.com/o/ab?x=1']) expect(chatUrlOk(b)).toBe(false);
  });
  it('프로필 입력의 첫 문제를 해요체로 알려 준다', () => {
    const ok = { nickname: '가나다', fields: ['개발'], bio: '', chatUrl: 'https://open.kakao.com/o/abc123', consent: true };
    expect(profileProblem(ok)).toBeNull();
    expect(profileProblem({ ...ok, nickname: '가' })).toMatch(/닉네임/);
    expect(profileProblem({ ...ok, fields: [] })).toMatch(/분야/);
    expect(profileProblem({ ...ok, chatUrl: 'https://x.com' })).toMatch(/오픈채팅/);
    expect(profileProblem({ ...ok, consent: false })).toMatch(/동의/);
    expect(profileProblem({ ...ok, bio: 'x'.repeat(TEAM_LIMITS.bio + 1) })).toMatch(/한 줄 소개/);
  });
  it('요청 상태 문구', () => {
    // 받은 요청과 보낸 요청은 방향이 반대라 문구도 나눈다(검수 r13)
    expect(stateLabel('pending', 'in')).toBe('내 답을 기다려요');   // 17회차(gk16c) — 내가 답할 차례
    expect(stateLabel('accepted', 'in')).toBe('수락했어요');
    expect(stateLabel('declined', 'in')).toBe('거절했어요');
    expect(stateLabel('pending', 'out')).toBe('상대 답을 기다려요');
    expect(stateLabel('accepted', 'out')).toBe('상대가 수락했어요');
    expect(stateLabel('declined', 'out')).toBe('상대가 거절했어요');
    expect(requestStateOnCard(null)).toBeNull();
    expect(requestStateOnCard('incoming-pending')).toBe('상대가 먼저 요청했어요');
    expect(requestStateOnCard('pending')).toBe('요청했어요');
    expect(requestStateOnCard('accepted')).toBe('상대가 수락했어요');   // 보낸 요청 문구와 같게(검수 gk11c)
  });
  it('오류 응답은 원인+해결 문구로', () => {
    expect(apiMessage(429, undefined)).toMatch(/잠시 뒤|내일/);
    expect(apiMessage(0, undefined)).toMatch(/연결/);
    expect(apiMessage(400, '닉네임은 2자 이상이어야 해요')).toBe('닉네임은 2자 이상이어야 해요');
    expect(apiMessage(500, undefined)).toMatch(/다시/);
  });
});

function fakeIo(handler: (url: string, init: RequestInit) => { status: number; body: unknown } | 'throw'): { io: TeamIo; calls: { url: string; init: RequestInit }[]; store: Record<string, string> } {
  const calls: { url: string; init: RequestInit }[] = [];
  const store: Record<string, string> = {};
  const io: TeamIo = {
    fetch: async (url, init) => {
      calls.push({ url, init: init ?? {} });
      const r = handler(url, init ?? {});
      if (r === 'throw') throw new Error('net');
      return { status: r.status, ok: r.status < 300, json: async () => r.body } as Response;
    },
    getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; },
    random: (n) => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255),
  };
  return { io, calls, store };
}

describe('팀 API 클라이언트', () => {
  it('토큰은 32자리 16진수, 기기에 한 번만 만든다', () => {
    const { io, store } = fakeIo(() => ({ status: 200, body: {} }));
    const t = newToken(io);
    expect(t).toMatch(/^[a-f0-9]{32}$/);
    const c = createTeamClient(io);
    expect(c.token()).toMatch(/^[a-f0-9]{32}$/);
    expect(store.gk_team_token).toBe(c.token());
    expect(createTeamClient(io).token()).toBe(c.token());
  });
  it('요청마다 X-Team-Token 헤더, 경로는 /api/team/', async () => {
    const { io, calls } = fakeIo(() => ({ status: 200, body: { candidates: [] } }));
    const c = createTeamClient(io);
    const r = await c.candidates();
    expect(r.ok).toBe(true);
    expect(calls[0].url).toBe('/api/team/candidates');
    expect((calls[0].init.headers as Record<string, string>)['x-team-token']).toBe(c.token());
  });
  it('실패는 throw가 아니라 {ok:false, message}, 네트워크 끊김도 같은 꼴', async () => {
    const a = createTeamClient(fakeIo(() => ({ status: 409, body: { error: { code: 'no_recruit', message: '필요한 분야를 먼저 골라 주세요' } } })).io);
    expect(await a.candidates()).toEqual({ ok: false, status: 409, code: 'no_recruit', message: '필요한 분야를 먼저 골라 주세요' });
    const b = createTeamClient(fakeIo(() => 'throw').io);
    const r = await b.candidates();
    expect(r).toMatchObject({ ok: false, status: 0 });
  });
  it('요청·수락·차단·신고·삭제가 맞는 경로·메서드로 간다', async () => {
    const { io, calls } = fakeIo(() => ({ status: 200, body: {} }));
    const c = createTeamClient(io);
    await c.sendRequest('p0123456789ab'); await c.accept('r0123456789ab'); await c.decline('r0123456789ab'); await c.cancel('r0123456789ab');
    await c.block('p0123456789ab'); await c.report('p0123456789ab', '스팸·광고'); await c.deleteProfile();
    expect(calls.map((x) => `${x.init.method} ${x.url}`)).toEqual([
      'POST /api/team/requests', 'POST /api/team/requests/r0123456789ab/accept', 'POST /api/team/requests/r0123456789ab/decline', 'POST /api/team/requests/r0123456789ab/cancel',
      'POST /api/team/blocks', 'POST /api/team/reports', 'DELETE /api/team/profile',
    ]);
  });
  it('내 프로필이 없으면 200 {profile:null} → data null(오류 아님)', async () => {
    const c = createTeamClient(fakeIo(() => ({ status: 200, body: { profile: null } })).io);
    expect(await c.myProfile()).toEqual({ ok: true, data: null });
  });
  it('내 프로필이 없으면(404) null로 돌려준다(옛 서버도 견딘다)', async () => {
    const c = createTeamClient(fakeIo(() => ({ status: 404, body: { error: { code: 'no_profile', message: 'x' } } })).io);
    expect(await c.myProfile()).toEqual({ ok: true, data: null });
  });
});
