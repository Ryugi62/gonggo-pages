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
export { teamActivity, markRequestsSeen, seenRequests } from '@gonggokok/core/team-activity';
export const BASE = '/api/team';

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
    board: () => call<any>('GET', '/board'),
    boardAction: (path: string, data: unknown) => call<unknown>('POST','/board'+path,data),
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
    saveRecruit: (needFields: string[], title = '', ideaLine = '', listing: { slug: string; name: string } | null = null) => call<{ recruit: any }>('POST', '/recruit', { needFields, title, ideaLine, ...recruitListingBody(listing) }),   // §64 어느 공고의 모집인지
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

/** §64 모집이 가리키는 공고(서버 parseRecruit의 listingSlug·listingName) */
export const recruitListingBody = (l: { slug: string; name: string } | null): { listingSlug: string | null; listingName: string | null } => (l ? { listingSlug: l.slug, listingName: l.name } : { listingSlug: null, listingName: null });

/** §64 요청 카드의 공고 줄 — 받는 사람이 어느 공고의 요청인지 본다. 공고가 없거나 slug 꼴이 아니면 null */
export function requestListingLink(r: { listingSlug?: string | null; listingName?: string | null }): { text: string; href: string } | null {
  if (!r.listingSlug || !/^[A-Za-z0-9_-]{1,160}$/.test(r.listingSlug)) return null;
  return { text: `공고 · ${r.listingName || r.listingSlug}`, href: `/g/${r.listingSlug}/` };
}

/** §65 공고별 모집 — 모집이 없거나 지금 고른 공고(?g=·마지막 고른 공고)와 모집의 공고가 다르면 분야 단계로 가서 이 공고로 다시 저장한다(이전 공고 모집 재사용 0). 공고를 안 고르고 온 길은 지금 모집 그대로 */
export function needsNewRecruit(recruit: { listingSlug?: string | null } | null, slug: string | null): boolean {
  if (!recruit) return true;
  return !!slug && recruit.listingSlug !== slug;
}

/** 프로필 만들기로 갔다 와도 고른 공고가 주소로 이어진다 — slug 꼴이 아니면 붙이지 않는다 */
export function teamPathWithListing(path: string, slug: string | null): string {
  if (!slug || !/^[A-Za-z0-9_-]{1,160}$/.test(slug)) return path;
  return `${path}${path.includes('?') ? '&' : '?'}g=${encodeURIComponent(slug)}`;
}

export { mountTeamBoard } from '@gonggokok/core/team-board';
