// SPEC §51 — 팀 매칭 API 클라이언트. fetch·저장소는 주입(시험·화면이 각자 연결), 기기 토큰은 서버에 해시만 간다.
import { apiMessage } from '../domain/teamForm.ts';

export interface TeamIo {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  getItem: (k: string) => string | null;
  setItem: (k: string, v: string) => void;
  random: (n: number) => Uint8Array;
}
export type Result<T> = { ok: true; data: T } | { ok: false; status: number; code?: string; message: string };

const KEY = 'gk_team_token';
const BASE = '/api/team';

export function newToken(io: TeamIo): string {
  return [...io.random(16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function createTeamClient(io: TeamIo) {
  let tok = io.getItem(KEY);
  if (!tok || !/^[a-f0-9]{32}$/.test(tok)) { tok = newToken(io); io.setItem(KEY, tok); }
  const token = tok;

  async function call<T>(method: string, path: string, body?: unknown): Promise<Result<T>> {
    let res: Response;
    try {
      res = await io.fetch(BASE + path, {
        method,
        headers: { 'content-type': 'application/json', 'x-team-token': token },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch { return { ok: false, status: 0, message: apiMessage(0) }; }
    let json: any = null;
    try { json = await res.json(); } catch { /* 본문 없음 */ }
    if (res.ok) return { ok: true, data: json as T };
    return { ok: false, status: res.status, code: json?.error?.code, message: apiMessage(res.status, json?.error?.message) };
  }

  return {
    token: () => token,
    /** 프로필이 없으면 {ok:true, data:null} */
    async myProfile(): Promise<Result<any | null>> {
      const r = await call<{ profile: any }>('GET', '/profile');
      if (r.ok) return { ok: true, data: r.data.profile };
      return r.status === 404 ? { ok: true, data: null } : r;
    },
    saveProfile: (p: unknown) => call<{ id: string }>('POST', '/profile', p),
    deleteProfile: () => call<{ deleted: boolean }>('DELETE', '/profile'),
    async myRecruit(): Promise<Result<any | null>> {
      const r = await call<{ recruit: any }>('GET', '/recruit');
      if (r.ok) return { ok: true, data: r.data.recruit };
      return r.status === 404 ? { ok: true, data: null } : r;
    },
    saveRecruit: (needFields: string[], title = '', ideaLine = '') => call<{ recruit: any }>('POST', '/recruit', { needFields, title, ideaLine }),
    candidates: () => call<{ candidates: any[]; recruit: any }>('GET', '/candidates'),
    sendRequest: (toId: string, message = '') => call<{ id: string }>('POST', '/requests', { toId, message }),
    requests: (box: 'in' | 'out') => call<{ requests: any[] }>('GET', `/requests?box=${box}`),
    accept: (id: string) => call<{ state: string; peer: any }>('POST', `/requests/${id}/accept`),
    decline: (id: string) => call<{ state: string }>('POST', `/requests/${id}/decline`),
    cancel: (id: string) => call<{ cancelled: boolean }>('POST', `/requests/${id}/cancel`),
    block: (targetId: string) => call<{ blocked: boolean }>('POST', '/blocks', { targetId }),
    report: (targetId: string, reason: string, detail = '') => call<{ reported: boolean }>('POST', '/reports', { targetId, reason, detail }),
  };
}
export type TeamClient = ReturnType<typeof createTeamClient>;
