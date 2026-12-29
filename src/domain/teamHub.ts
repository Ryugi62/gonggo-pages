// SPEC §125 — 팀원 찾기 화면의 규칙. 주소, 거르기, 쓰기 칸 검사. 순수.
import { chatUrlOk, TEAM_LIMITS } from './teamForm.ts';
import { daysTo, type TeamEvent } from './teamPick.ts';

export interface Post { id: string; slug: string; role: string; region: string; slots: number; remaining: number; until: string; mine: boolean; state: string | null; meeting?: string; experience?: string }
export interface Board { posts: Post[]; registered: boolean; regions: string[]; roles: string[]; meetings?: string[]; experiences?: string[] }

export type View = 'home' | 'contest' | 'post' | 'new' | 'done' | 'people' | 'mine';
export interface Route { v: View; g: string | null; p: string | null }
const SLUG = /^[A-Za-z0-9_-]{1,200}$/;
const good = (s: string | null, re: RegExp) => (s && re.test(s) ? s : null);

/** 주소 → 화면. board가 있든 없든 같다 */
export function readRoute(search: string, hash: string): Route {
  const q = new URLSearchParams(search), raw = q.get('g'), g = good(raw, SLUG), p = good(q.get('p'), /^b[0-9a-f]{12}$/);
  const v: View = hash === '#reqs' ? 'mine' : hash === '#need' ? 'people' : hash === '#new' ? 'new' : q.has('p') ? 'post' : raw !== null ? 'contest' : 'home';
  return { v, g, p };
}
export function urlOf(v: View, id?: string | null): string {
  const g = id ? `?g=${encodeURIComponent(id)}` : '';
  return v === 'post' ? `/team/?p=${id}` : v === 'mine' ? '/team/#reqs' : v === 'people' ? `/team/${g}#need` : v === 'new' ? `/team/${g}#new` : v === 'home' ? '/team/' : `/team/${g}`;
}
/** 이미 나간 주소에서 board와 saved만 지운다 */
export function cleanUrl(path: string, search: string, hash: string): string {
  const q = new URLSearchParams(search); q.delete('board'); q.delete('saved');
  const s = q.toString();
  return path + (s ? `?${s}` : '') + hash;
}

export interface Filter { role: string; region: string; meeting: string; experience: string; topic: number | null }
export const NO_FILTER: Filter = { role: '', region: '', meeting: '', experience: '', topic: null };
export const FILTER_FROM = 9;
export const openPosts = (b: Board | null): Post[] => (b?.posts ?? []).filter((p) => p.remaining > 0).sort((x, y) => x.until.localeCompare(y.until));
/** 내가 이 대회로 이미 모집 중인가 — 서버는 같은 대회의 두 번째 글을 받지 않는다 */
export const isRecruiting = (b: Board | null, slug: string | null): boolean => !!slug && openPosts(b).some((p) => p.mine && p.slug === slug);
export const filterTeams = (posts: readonly Post[], f: Filter): Post[] => posts.filter((p) => (!f.role || p.role === f.role) && (!f.region || p.region === f.region) && (!f.meeting || p.meeting === f.meeting) && (!f.experience || p.experience === f.experience));
export const moreCount = (f: Filter): number => [f.region, f.meeting, f.experience].filter(Boolean).length;

export interface Draft { g: string | null; role: string; slots: number; region: string; until: string; meeting: string; experience: string; nick: string; field: string; chat: string; consent: boolean; publish: boolean; q: string }
export const newDraft = (): Draft => ({ g: null, role: '', slots: 1, region: '온라인', until: '', meeting: '', experience: '', nick: '', field: '', chat: '', consent: false, publish: false, q: '' });
/** 공고를 고르면 모집 마감일은 공고 마감일. 상시면 비워 두고 고르게 한다 */
export const pickEvent = (d: Draft, e: Pick<TeamEvent, 'slug' | 'deadline'> | null): Draft => ({ ...d, g: e?.slug ?? null, until: e?.deadline ?? '', q: '' });

export type Problems = Partial<Record<'g' | 'role' | 'region' | 'until' | 'nick' | 'field' | 'chat' | 'consent' | 'publish', string>>;
export function profileProblems(d: Draft): Problems {
  const n = [...d.nick.trim()].length, out: Problems = {};
  if (n < TEAM_LIMITS.nicknameMin) out.nick = `닉네임을 ${TEAM_LIMITS.nicknameMin}자 이상 적어 주세요`;
  else if (n > TEAM_LIMITS.nicknameMax) out.nick = `닉네임은 ${TEAM_LIMITS.nicknameMax}자까지 쓸 수 있어요`;
  if (!d.field) out.field = '하나 골라 주세요';
  if (!chatUrlOk(d.chat)) out.chat = 'https://open.kakao.com/o/ 로 시작하는 주소를 붙여 넣어 주세요';
  if (!d.consent) out.consent = '동의해야 이어갈 수 있어요';
  return out;
}
export function postProblems(d: Draft, today: string, deadline: string | null, registered: boolean): Problems {
  const out: Problems = {};
  if (!d.g) out.g = '공고를 골라 주세요';
  if (!d.role) out.role = '역할을 골라 주세요';
  if (!d.region) out.region = '만나는 곳을 골라 주세요';
  if (d.g && !/^20\d\d-\d\d-\d\d$/.test(d.until)) out.until = '모집 마감일을 골라 주세요';
  else if (d.g && daysTo(d.until, today) < 0) out.until = '오늘이나 그 뒤로 골라 주세요';
  else if (d.g && deadline && d.until > deadline) out.until = '공고 마감일까지만 고를 수 있어요';
  if (!registered) Object.assign(out, profileProblems(d));
  if (!d.publish) out.publish = '공개에 동의해야 올릴 수 있어요';
  return out;
}
/** 이 칸은 이제 맞는가 — 적는 중에 물어, 안내를 다음 누름 전에 지운다 */
export const settled = (k: keyof Problems, d: Draft, today: string, deadline: string | null): boolean => !(k in postProblems(d, today, deadline, false));
export const postBody = (d: Draft) => ({ slug: d.g, role: d.role, region: d.region, slots: d.slots, until: d.until, publish: d.publish, ...(d.meeting ? { meeting: d.meeting } : {}), ...(d.experience ? { experience: d.experience } : {}) });
export const profileBody = (d: Draft) => ({ nickname: d.nick.trim(), fields: [d.field], bio: '', awards: [], chatUrl: d.chat.trim(), consent: d.consent });

/** 이 탭에만 남기는 것 — 오픈채팅 주소와 동의는 뺀다 */
export const draftToKeep = (d: Draft): string => JSON.stringify({ ...d, chat: undefined, consent: undefined, publish: undefined });
export function draftFrom(raw: string | null): Draft {
  const d = newDraft();
  try {
    const v = JSON.parse(raw ?? 'null') as Record<string, unknown> | null;
    if (v && typeof v === 'object') for (const k of ['g', 'role', 'region', 'until', 'meeting', 'experience', 'nick', 'field', 'q'] as const) if (typeof v[k] === 'string') d[k] = v[k];
    if (v && Number.isInteger(v.slots) && (v.slots as number) >= 1 && (v.slots as number) <= 20) d.slots = v.slots as number;
  } catch { /* 새로 쓴다 */ }
  return d;
}
